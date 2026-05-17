import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_SECRET =
  process.env.EMS_SESSION_SECRET ?? "ems-local-session-secret-change-me";

type SessionRole = "student" | "judge";

function createSignature(payload: string) {
  return createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("hex");
}

function createRoleSessionToken(role: SessionRole, identifier: string) {
  const payload = `${role}:${identifier}`;
  return `${payload}.${createSignature(payload)}`;
}

function readSignedPayload(token: string | undefined) {
  if (!token) {
    return null;
  }

  const separatorIndex = token.lastIndexOf(".");

  if (separatorIndex === -1) {
    return null;
  }

  const payload = token.slice(0, separatorIndex);
  const signature = token.slice(separatorIndex + 1);

  if (!payload || !signature) {
    return null;
  }

  const expected = createSignature(payload);

  if (signature.length !== expected.length) {
    return null;
  }

  const isValid = timingSafeEqual(
    Buffer.from(signature, "utf8"),
    Buffer.from(expected, "utf8"),
  );

  return isValid ? payload : null;
}

export function createStudentSessionToken(registrationNumber: string) {
  return createRoleSessionToken("student", registrationNumber);
}

export function createJudgeSessionToken(username: string) {
  return createRoleSessionToken("judge", username);
}

export function createSessionToken(registrationNumber: string) {
  return createStudentSessionToken(registrationNumber);
}

export function readSessionRegistrationNumber(token: string | undefined) {
  const payload = readSignedPayload(token);

  if (!payload) {
    return null;
  }

  if (!payload.includes(":")) {
    return payload;
  }

  const [role, identifier] = payload.split(":");
  return role === "student" && identifier ? identifier : null;
}

export function readSessionJudgeUsername(token: string | undefined) {
  const payload = readSignedPayload(token);

  if (!payload) {
    return null;
  }

  const [role, identifier] = payload.split(":");
  return role === "judge" && identifier ? identifier : null;
}
