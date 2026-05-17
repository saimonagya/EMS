"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createJudgeSessionToken,
  createSessionToken,
  readSessionJudgeUsername,
  readSessionRegistrationNumber,
} from "@/lib/auth";
import {
  authenticateJudge,
  authenticateStudent,
  assignJudgeToEvent,
  createApplicationForStudent,
  createEvent,
  createJudge,
  lockScoreDraftById,
  removeJudgeById,
  submitJudgeScoreDraft,
  unassignJudgeFromEvent,
  updateApplicationStatusById,
  updateApplicationStatusForJudge,
  validateScoreDraftById,
} from "@/lib/db";

function readField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readNumberField(formData: FormData, key: string) {
  return Number(readField(formData, key));
}

function readRepeatedStringFields(formData: FormData, key: string) {
  return formData
    .getAll(key)
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean);
}

const useSecureCookies = process.env.VERCEL === "1";

export async function loginStudent(formData: FormData) {
  const registrationNumber = readField(formData, "registrationNumber");
  const phoneNumber = readField(formData, "phoneNumber");
  const student = authenticateStudent(registrationNumber, phoneNumber);

  if (!student) {
    redirect("/?error=invalid-login#login");
  }

  const cookieStore = await cookies();
  cookieStore.set("ems_session", createSessionToken(student.registrationNumber), {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies,
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  redirect("/?message=welcome#portal");
}

export async function logoutStudent() {
  const cookieStore = await cookies();
  cookieStore.delete("ems_session");
  redirect("/?message=signed-out");
}

export async function applyToEvent(formData: FormData) {
  const cookieStore = await cookies();
  const session = cookieStore.get("ems_session")?.value;
  const registrationNumber = readSessionRegistrationNumber(session);
  const eventId = Number(readField(formData, "eventId"));
  const teamName = readField(formData, "teamName");
  const memberNames = readRepeatedStringFields(formData, "memberName");
  const memberRegistrations = formData
    .getAll("memberRegistration")
    .map((value) => (typeof value === "string" ? value.trim() : ""));
  const teamMembers = memberNames.map((name, index) => ({
    name,
    registrationNumber: memberRegistrations[index] || null,
  }));

  if (!registrationNumber || Number.isNaN(eventId)) {
    redirect("/?error=login-required#login");
  }

  try {
    const status = createApplicationForStudent(
      registrationNumber,
      eventId,
      teamName || null,
      teamMembers,
    );
    revalidatePath("/");
    redirect(`/?message=${status === "waitlisted" ? "waitlisted" : "applied"}#events`);
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "registration-failed";
    redirect(`/?error=${reason}#events`);
  }
}

export async function loginJudge(formData: FormData) {
  const username = readField(formData, "username");
  const accessCode = readField(formData, "accessCode");
  const judge = authenticateJudge(username, accessCode);

  if (!judge) {
    redirect("/judge?error=invalid-judge-login#judge-login");
  }

  const cookieStore = await cookies();
  cookieStore.set("ems_session", createJudgeSessionToken(judge.username), {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies,
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  redirect("/judge?message=judge-welcome#score-queue");
}

export async function logoutJudge() {
  const cookieStore = await cookies();
  cookieStore.delete("ems_session");
  redirect("/judge?message=signed-out");
}

export async function createEventAction(formData: FormData) {
  try {
    createEvent({
      name: readField(formData, "name"),
      description: readField(formData, "description"),
      eventType: readField(formData, "eventType") === "team" ? "team" : "individual",
      teamSize: Number(readField(formData, "teamSize")) || 1,
      maxParticipants: Number(readField(formData, "maxParticipants")) || 1,
      startAt: readField(formData, "startAt"),
      endAt: readField(formData, "endAt"),
      ruleSummary: readField(formData, "ruleSummary"),
    });
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/admin?message=event-created#event-config");
  } catch (error) {
    const reason = error instanceof Error ? error.message : "invalid-event";
    redirect(`/admin?error=${reason}#event-config`);
  }
}

export async function createJudgeAction(formData: FormData) {
  try {
    createJudge({
      name: readField(formData, "name"),
      expertise: readField(formData, "expertise"),
      username: readField(formData, "username"),
      accessCode: readField(formData, "accessCode"),
    });
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/admin?message=judge-created#judges");
  } catch (error) {
    const reason = error instanceof Error ? error.message : "invalid-judge";
    redirect(`/admin?error=${reason}#judges`);
  }
}

export async function removeJudgeAction(formData: FormData) {
  const judgeId = readNumberField(formData, "judgeId");

  if (Number.isNaN(judgeId)) {
    redirect("/admin?error=invalid-judge#judges");
  }

  try {
    removeJudgeById(judgeId);
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/admin?message=judge-removed#judges");
  } catch (error) {
    const reason = error instanceof Error ? error.message : "invalid-judge";
    redirect(`/admin?error=${reason}#judges`);
  }
}

export async function assignJudgeToEventAction(formData: FormData) {
  const judgeId = readNumberField(formData, "judgeId");
  const eventId = readNumberField(formData, "eventId");

  if (Number.isNaN(judgeId) || Number.isNaN(eventId)) {
    redirect("/admin?error=invalid-assignment#judges");
  }

  try {
    assignJudgeToEvent({ judgeId, eventId });
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/admin?message=judge-assigned#judges");
  } catch (error) {
    const reason = error instanceof Error ? error.message : "invalid-assignment";
    redirect(`/admin?error=${reason}#judges`);
  }
}

export async function unassignJudgeFromEventAction(formData: FormData) {
  const judgeId = readNumberField(formData, "judgeId");
  const eventId = readNumberField(formData, "eventId");

  if (Number.isNaN(judgeId) || Number.isNaN(eventId)) {
    redirect("/admin?error=invalid-assignment#judges");
  }

  try {
    unassignJudgeFromEvent({ judgeId, eventId });
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/admin?message=judge-unassigned#judges");
  } catch (error) {
    const reason = error instanceof Error ? error.message : "invalid-assignment";
    redirect(`/admin?error=${reason}#judges`);
  }
}

export async function validateScoreDraft(formData: FormData) {
  const draftId = Number(readField(formData, "draftId"));

  if (Number.isNaN(draftId)) {
    redirect("/admin?error=invalid-draft#score-queue");
  }

  validateScoreDraftById(draftId);
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/judge");
  redirect("/admin?message=score-validated#score-queue");
}

export async function lockScoreDraft(formData: FormData) {
  const draftId = Number(readField(formData, "draftId"));

  if (Number.isNaN(draftId)) {
    redirect("/admin?error=invalid-draft#score-queue");
  }

  lockScoreDraftById(draftId);
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/judge");
  redirect("/admin?message=score-locked#score-queue");
}

export async function approveApplicationRequest(formData: FormData) {
  const applicationId = readNumberField(formData, "applicationId");

  if (Number.isNaN(applicationId)) {
    redirect("/admin?error=invalid-application#applications");
  }

  try {
    updateApplicationStatusById(applicationId, "approved");
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/admin?message=application-approved#applications");
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "application-update-failed";
    redirect(`/admin?error=${reason}#applications`);
  }
}

export async function rejectApplicationRequest(formData: FormData) {
  const applicationId = readNumberField(formData, "applicationId");

  if (Number.isNaN(applicationId)) {
    redirect("/admin?error=invalid-application#applications");
  }

  try {
    updateApplicationStatusById(applicationId, "rejected");
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/admin?message=application-rejected#applications");
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "application-update-failed";
    redirect(`/admin?error=${reason}#applications`);
  }
}

export async function approveJudgeApplicationRequest(formData: FormData) {
  const cookieStore = await cookies();
  const username = readSessionJudgeUsername(cookieStore.get("ems_session")?.value);
  const applicationId = readNumberField(formData, "applicationId");

  if (!username) {
    redirect("/judge?error=judge-login-required#judge-login");
  }

  if (Number.isNaN(applicationId)) {
    redirect("/judge?error=invalid-application#request-review");
  }

  try {
    updateApplicationStatusForJudge(username, applicationId, "approved");
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/judge?message=application-approved#request-review");
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "application-update-failed";
    redirect(`/judge?error=${reason}#request-review`);
  }
}

export async function rejectJudgeApplicationRequest(formData: FormData) {
  const cookieStore = await cookies();
  const username = readSessionJudgeUsername(cookieStore.get("ems_session")?.value);
  const applicationId = readNumberField(formData, "applicationId");

  if (!username) {
    redirect("/judge?error=judge-login-required#judge-login");
  }

  if (Number.isNaN(applicationId)) {
    redirect("/judge?error=invalid-application#request-review");
  }

  try {
    updateApplicationStatusForJudge(username, applicationId, "rejected");
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect("/judge?message=application-rejected#request-review");
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "application-update-failed";
    redirect(`/judge?error=${reason}#request-review`);
  }
}

export async function submitJudgeScore(formData: FormData) {
  const cookieStore = await cookies();
  const username = readSessionJudgeUsername(cookieStore.get("ems_session")?.value);
  const applicationId = readNumberField(formData, "applicationId");

  if (!username) {
    redirect("/judge?error=judge-login-required#judge-login");
  }

  if (Number.isNaN(applicationId)) {
    redirect("/judge?error=invalid-application#score-queue");
  }

  try {
    submitJudgeScoreDraft({
      judgeUsername: username,
      applicationId,
      roundName: readField(formData, "roundName") || "Round 1",
      metrics: [
        readNumberField(formData, "metric1"),
        readNumberField(formData, "metric2"),
        readNumberField(formData, "metric3"),
        readNumberField(formData, "metric4"),
        readNumberField(formData, "metric5"),
      ],
    });
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/judge");
    redirect(`/judge?message=score-saved#score-target-${applicationId}`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "score-save-failed";
    redirect(`/judge?error=${reason}#score-queue`);
  }
}
