import crypto from "node:crypto";
import { promisify } from "node:util";
import fastifyJwt from "@fastify/jwt";
import { query } from "./db.js";

const scryptAsync = promisify(crypto.scrypt);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?\d{7,15}$/;

export function normalizeIdentifier(raw) {
  if (typeof raw !== "string") return { type: null, value: "" };
  const trimmed = raw.trim();
  if (EMAIL_REGEX.test(trimmed)) {
    return { type: "email", value: trimmed.toLowerCase() };
  }
  const compactPhone = trimmed.replace(/[\s()-]/g, "");
  if (PHONE_REGEX.test(compactPhone)) {
    const normalized = compactPhone.startsWith("+")
      ? compactPhone
      : compactPhone.length === 9 && compactPhone.startsWith("9")
      ? `+51${compactPhone}`
      : `+${compactPhone}`;
    return { type: "phone", value: normalized };
  }
  return { type: null, value: trimmed };
}

export function isStrongPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  );
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${Buffer.from(derived).toString("hex")}`;
}

export async function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash).split(":");
  if (!salt || !keyHex) return false;
  const derived = await scryptAsync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = Buffer.from(derived);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function serializeUser(row) {
  return {
    id: row.id,
    name: row.full_name,
    email: row.email,
    phone: row.phone,
    identifier: row.email ?? row.phone,
    isVerified: row.is_verified,
    createdAt: row.created_at,
  };
}

function createHttpError(statusCode, message, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  return error;
}

async function findUserByIdentifier(identifier) {
  const norm = normalizeIdentifier(identifier);
  if (!norm.type) return null;

  const sql =
    norm.type === "email"
      ? "SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1"
      : "SELECT * FROM users WHERE phone = $1 LIMIT 1";
  const result = await query(sql, [norm.value]);
  return result.rows[0] ?? null;
}

export async function registerAuth(app) {
  const secret = process.env.JWT_SECRET?.trim() || "safemeet-dev-secret-change-in-prod";
  await app.register(fastifyJwt, {
    secret,
    sign: { expiresIn: "7d" },
  });

  app.decorate("authenticate", async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ message: "Sesión expirada o token inválido." });
    }
  });

  app.decorate("requireAuthIfEnabled", async (request, reply) => {
    if (process.env.REQUIRE_AUTH === "true") {
      try {
        await request.jwtVerify();
      } catch {
        return reply.code(401).send({ message: "Se requiere iniciar sesión para realizar esta acción." });
      }
    }
  });

  // HU-4.1: Registro de usuario
  app.post("/api/v1/auth/register", async (request, reply) => {
    const { fullName, name, email, phone, identifier, password } = request.body ?? {};
    const resolvedName = String(fullName ?? name ?? "").trim();
    if (resolvedName.length < 2) {
      throw createHttpError(400, "Ingresa tu nombre completo (mínimo 2 caracteres).");
    }
    if (!isStrongPassword(password)) {
      throw createHttpError(
        400,
        "La contraseña debe tener al menos 8 caracteres, una letra y un número."
      );
    }

    let normEmail = null;
    let normPhone = null;

    if (email) {
      const n = normalizeIdentifier(email);
      if (n.type !== "email") throw createHttpError(400, "Correo electrónico inválido.");
      normEmail = n.value;
    }
    if (phone) {
      const n = normalizeIdentifier(phone);
      if (n.type !== "phone") throw createHttpError(400, "Número telefónico inválido.");
      normPhone = n.value;
    }
    if (!normEmail && !normPhone && identifier) {
      const n = normalizeIdentifier(identifier);
      if (n.type === "email") normEmail = n.value;
      else if (n.type === "phone") normPhone = n.value;
    }

    if (!normEmail && !normPhone) {
      throw createHttpError(400, "Debes ingresar un correo electrónico o número de teléfono válido.");
    }

    if (normEmail) {
      const dup = await query("SELECT id FROM users WHERE LOWER(email) = LOWER($1)", [normEmail]);
      if (dup.rowCount > 0) {
        throw createHttpError(409, "Ya existe una cuenta registrada con ese correo.");
      }
    }
    if (normPhone) {
      const dup = await query("SELECT id FROM users WHERE phone = $1", [normPhone]);
      if (dup.rowCount > 0) {
        throw createHttpError(409, "Ya existe una cuenta registrada con ese teléfono.");
      }
    }

    const passwordHash = await hashPassword(password);
    const inserted = await query(
      `INSERT INTO users (full_name, email, phone, password_hash, is_verified)
       VALUES ($1, $2, $3, $4, FALSE)
       RETURNING *`,
      [resolvedName, normEmail, normPhone, passwordHash]
    );
    const userRow = inserted.rows[0];
    const otp = generateOtpCode();
    await query(
      `INSERT INTO verification_codes (user_id, code) VALUES ($1, $2)`,
      [userRow.id, otp]
    );

    const response = {
      message: "Usuario registrado. Verifica tu cuenta con el código de 6 dígitos.",
      user: serializeUser(userRow),
    };
    if (process.env.NODE_ENV !== "production") {
      response.devCode = otp;
    }
    return reply.code(201).send(response);
  });

  // HU-4.1: Verificación OTP
  app.post("/api/v1/auth/verify", async (request) => {
    const { identifier, code } = request.body ?? {};
    const cleanCode = String(code ?? "").trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      throw createHttpError(400, "El código de verificación debe tener 6 dígitos.");
    }

    const userRow = await findUserByIdentifier(identifier);
    if (!userRow) {
      throw createHttpError(404, "No encontramos una cuenta con ese identificador.");
    }

    const otpResult = await query(
      `SELECT * FROM verification_codes
       WHERE user_id = $1 AND used = FALSE AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [userRow.id]
    );
    const otpRow = otpResult.rows[0];
    if (!otpRow || otpRow.code !== cleanCode) {
      throw createHttpError(400, "Código incorrecto o expirado.");
    }

    await query("UPDATE verification_codes SET used = TRUE WHERE id = $1", [otpRow.id]);
    const updated = await query(
      "UPDATE users SET is_verified = TRUE, updated_at = NOW() WHERE id = $1 RETURNING *",
      [userRow.id]
    );
    const verifiedUser = updated.rows[0];
    const token = app.jwt.sign({
      sub: verifiedUser.id,
      identifier: verifiedUser.email ?? verifiedUser.phone,
    });

    return {
      token,
      user: serializeUser(verifiedUser),
    };
  });

  // Reenviar código OTP
  app.post("/api/v1/auth/resend-code", async (request) => {
    const { identifier } = request.body ?? {};
    const userRow = await findUserByIdentifier(identifier);
    if (!userRow) {
      throw createHttpError(404, "No encontramos una cuenta con ese identificador.");
    }

    await query(
      "UPDATE verification_codes SET used = TRUE WHERE user_id = $1 AND used = FALSE",
      [userRow.id]
    );
    const otp = generateOtpCode();
    await query(
      "INSERT INTO verification_codes (user_id, code) VALUES ($1, $2)",
      [userRow.id, otp]
    );

    const response = { message: "Nuevo código de verificación generado." };
    if (process.env.NODE_ENV !== "production") {
      response.devCode = otp;
    }
    return response;
  });

  // HU-4.2: Inicio de sesión
  app.post("/api/v1/auth/login", async (request) => {
    const { identifier, password } = request.body ?? {};
    if (!identifier || typeof password !== "string" || !password) {
      throw createHttpError(400, "Ingresa tu correo/teléfono y contraseña.");
    }

    const userRow = await findUserByIdentifier(identifier);
    if (!userRow) {
      throw createHttpError(401, "Credenciales inválidas.");
    }

    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) {
      throw createHttpError(401, "Credenciales inválidas.");
    }

    if (!userRow.is_verified) {
      throw createHttpError(
        403,
        "Tu cuenta aún no está verificada. Ingresa el código de verificación.",
        "ACCOUNT_NOT_VERIFIED"
      );
    }

    const token = app.jwt.sign({
      sub: userRow.id,
      identifier: userRow.email ?? userRow.phone,
    });

    return {
      token,
      user: serializeUser(userRow),
    };
  });

  // Perfil autenticado
  app.get("/api/v1/profile", { preHandler: [app.authenticate] }, async (request) => {
    const result = await query("SELECT * FROM users WHERE id = $1 LIMIT 1", [request.user.sub]);
    const userRow = result.rows[0];
    if (!userRow) throw createHttpError(404, "Usuario no encontrado.");
    return { user: serializeUser(userRow) };
  });

  app.patch("/api/v1/profile", { preHandler: [app.authenticate] }, async (request) => {
    const fullName = String(request.body?.fullName ?? request.body?.name ?? "").trim();
    if (fullName.length < 2) {
      throw createHttpError(400, "El nombre debe tener al menos 2 caracteres.");
    }
    const result = await query(
      "UPDATE users SET full_name = $1, updated_at = NOW() WHERE id = $2 RETURNING *",
      [fullName, request.user.sub]
    );
    if (result.rowCount === 0) throw createHttpError(404, "Usuario no encontrado.");
    return { user: serializeUser(result.rows[0]) };
  });
}
