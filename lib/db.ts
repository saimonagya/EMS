import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export type EventType = "individual" | "team";
export type ApplicationStatus =
  | "pending"
  | "approved"
  | "waitlisted"
  | "withdrawn"
  | "rejected";
export type ScoreStatus = "draft" | "validated" | "locked" | "disqualified";

export type TeamMember = {
  id: number;
  name: string;
  registrationNumber: string | null;
  role: string;
};

export type TeamRegistrationMember = {
  name: string;
  registrationNumber?: string | null;
};

export type DashboardStat = {
  label: string;
  value: string;
  detail: string;
};

export type EventCard = {
  id: number;
  name: string;
  description: string;
  eventType: EventType;
  teamSize: number;
  maxParticipants: number;
  status: string;
  startAt: string;
  endAt: string;
  ruleSummary: string;
  applicationCount: number;
  judges: string[];
  advancementRules: string[];
  rubricMetrics: Array<{
    name: string;
    weight: number;
  }>;
  userApplicationStatus: ApplicationStatus | null;
};

export type StudentProfile = {
  id: number;
  name: string;
  registrationNumber: string;
  semester: string;
  email: string;
};

export type StudentApplication = {
  id: number;
  eventName: string;
  eventType: EventType;
  status: ApplicationStatus;
  teamName: string | null;
  teamMembers: TeamMember[];
  appliedAt: string;
};

export type StudentScore = {
  id: number;
  eventName: string;
  roundName: string;
  judgeName: string;
  status: ScoreStatus;
  weightedTotal: number;
  adminNotes: string;
};

export type LeaderboardEntry = {
  eventName: string;
  eventType: EventType;
  participantName: string;
  registrationNumber: string | null;
  teamMembers: TeamMember[];
  score: number;
  latestRound: string;
};

export type AdminEventOverview = {
  id: number;
  name: string;
  eventType: EventType;
  teamSize: number;
  maxParticipants: number;
  status: string;
  startAt: string;
  endAt: string;
  judges: string[];
  advancementRules: string[];
};

export type AdminJudge = {
  id: number;
  name: string;
  username: string;
  expertise: string;
  assignedEvents: Array<{
    id: number;
    name: string;
  }>;
};

export type AdminApplication = {
  id: number;
  studentName: string;
  registrationNumber: string;
  eventName: string;
  eventType: EventType;
  status: ApplicationStatus;
  teamName: string | null;
  teamMembers: TeamMember[];
  appliedAt: string;
};

export type ScoreValidationItem = {
  id: number;
  applicationId: number | null;
  eventName: string;
  eventType: EventType;
  roundName: string;
  participantName: string;
  registrationNumber: string | null;
  teamMembers: TeamMember[];
  judgeName: string;
  weightedTotal: number;
  status: ScoreStatus;
  adminNotes: string;
};

export type JudgeProfile = {
  id: number;
  name: string;
  username: string;
  expertise: string;
};

export type JudgeAssignedEvent = {
  id: number;
  name: string;
  eventType: EventType;
  teamSize: number;
  maxParticipants: number;
  status: string;
  startAt: string;
  endAt: string;
};

export type JudgeApplicationReview = {
  id: number;
  studentName: string;
  registrationNumber: string;
  eventName: string;
  eventType: EventType;
  status: ApplicationStatus;
  teamName: string | null;
  teamMembers: TeamMember[];
  appliedAt: string;
};

export type JudgeScoreTarget = {
  applicationId: number;
  eventId: number;
  eventName: string;
  eventType: EventType;
  participantName: string;
  registrationNumber: string | null;
  teamName: string | null;
  teamMembers: TeamMember[];
  roundName: string;
  rubricMetrics: Array<{
    name: string;
    weight: number;
  }>;
  metric1: number;
  metric2: number;
  metric3: number;
  metric4: number;
  metric5: number;
  weightedTotal: number | null;
  scoreStatus: ScoreStatus | null;
  adminNotes: string | null;
};

declare global {
  var emsDatabase: DatabaseSync | undefined;
}

type CountRow = { count: number };
type StudentRow = {
  id: number;
  name: string;
  registration_number: string;
  semester: string;
  email: string;
  phone_hash: string;
  phone_salt: string;
};

type JudgeRow = {
  id: number;
  name: string;
  expertise: string;
  approved: number;
  username: string | null;
  access_code_hash: string | null;
  access_code_salt: string | null;
};

type EventRow = {
  id: number;
  name: string;
  description: string;
  event_type: EventType;
  team_size: number;
  max_participants: number;
  status: string;
  start_at: string;
  end_at: string;
  rule_summary: string;
};

function databaseFilePath() {
  const directory =
    process.env.EMS_SQLITE_DIR ??
    (process.env.VERCEL ? tmpdir() : path.join(process.cwd(), "data"));

  mkdirSync(directory, { recursive: true });
  return path.join(directory, "ems.sqlite");
}

function getDatabase() {
  if (!globalThis.emsDatabase) {
    const db = new DatabaseSync(databaseFilePath());
    db.exec("PRAGMA foreign_keys = ON;");
    initializeSchema(db);
    migrateSchema(db);
    seedDatabase(db);
    hydrateDatabase(db);
    globalThis.emsDatabase = db;
  }

  return globalThis.emsDatabase!;
}

function hashSecret(secret: string, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(secret, salt, 64).toString("hex");
  return { hash, salt };
}

function verifySecret(
  secret: string,
  salt: string,
  storedHash: string,
) {
  const derivedHash = scryptSync(secret, salt, 64);
  const storedBuffer = Buffer.from(storedHash, "hex");

  if (storedBuffer.length !== derivedHash.length) {
    return false;
  }

  return timingSafeEqual(derivedHash, storedBuffer);
}

function hashPhoneNumber(phoneNumber: string, salt = randomBytes(16).toString("hex")) {
  return hashSecret(phoneNumber, salt);
}

function verifyPhoneNumber(
  phoneNumber: string,
  salt: string,
  storedHash: string,
) {
  return verifySecret(phoneNumber, salt, storedHash);
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      registration_number TEXT NOT NULL UNIQUE,
      semester TEXT NOT NULL,
      email TEXT NOT NULL,
      phone_hash TEXT NOT NULL,
      phone_salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS judges (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      expertise TEXT NOT NULL,
      username TEXT UNIQUE,
      access_code_hash TEXT,
      access_code_salt TEXT,
      approved INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      event_type TEXT NOT NULL CHECK(event_type IN ('individual', 'team')),
      team_size INTEGER NOT NULL,
      max_participants INTEGER NOT NULL,
      status TEXT NOT NULL,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      rule_summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS rubric_metrics (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      metric_order INTEGER NOT NULL,
      name TEXT NOT NULL,
      weight INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS advancement_rules (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      rule_text TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS event_judges (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      judge_id INTEGER NOT NULL REFERENCES judges(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'waitlisted', 'withdrawn', 'rejected')),
      team_name TEXT,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(student_id, event_id)
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      member_order INTEGER NOT NULL,
      name TEXT NOT NULL,
      registration_number TEXT,
      role TEXT NOT NULL DEFAULT 'Member'
    );

    CREATE TABLE IF NOT EXISTS score_drafts (
      id INTEGER PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      judge_id INTEGER NOT NULL REFERENCES judges(id) ON DELETE CASCADE,
      round_name TEXT NOT NULL,
      metric_1 INTEGER NOT NULL,
      metric_2 INTEGER NOT NULL,
      metric_3 INTEGER NOT NULL,
      metric_4 INTEGER NOT NULL,
      metric_5 INTEGER NOT NULL,
      weighted_total REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('draft', 'validated', 'locked', 'disqualified')),
      admin_notes TEXT NOT NULL,
      validated_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_team_members_application_id
      ON team_members(application_id);

    CREATE INDEX IF NOT EXISTS idx_score_drafts_judge_event_student
      ON score_drafts(judge_id, event_id, student_id);
  `);
}

function hasColumn(db: DatabaseSync, tableName: string, columnName: string) {
  return (
    db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>
  ).some((column) => column.name === columnName);
}

function migrateSchema(db: DatabaseSync) {
  if (!hasColumn(db, "judges", "username")) {
    db.exec("ALTER TABLE judges ADD COLUMN username TEXT");
  }

  if (!hasColumn(db, "judges", "access_code_hash")) {
    db.exec("ALTER TABLE judges ADD COLUMN access_code_hash TEXT");
  }

  if (!hasColumn(db, "judges", "access_code_salt")) {
    db.exec("ALTER TABLE judges ADD COLUMN access_code_salt TEXT");
  }
}

function upsertJudgeCredentials(
  db: DatabaseSync,
  judgeName: string,
  username: string,
  accessCode: string,
) {
  const { hash, salt } = hashSecret(accessCode);
  db.prepare(
    `
      UPDATE judges
      SET username = ?,
          access_code_hash = ?,
          access_code_salt = ?
      WHERE name = ?
        AND (username IS NULL OR access_code_hash IS NULL OR access_code_salt IS NULL)
    `,
  ).run(username, hash, salt, judgeName);
}

function ensureIndividualTalentEvents(db: DatabaseSync) {
  const insertEvent = db.prepare(`
    INSERT INTO events (
      name,
      description,
      event_type,
      team_size,
      max_participants,
      status,
      start_at,
      end_at,
      rule_summary
    ) VALUES (?, ?, 'individual', 1, ?, 'Open', ?, ?, ?)
  `);
  const demoEvents = [
    {
      name: "Solo Dance Battle",
      description:
        "Individual dance showcase for stage presence, rhythm, and choreography.",
      maxParticipants: 40,
      startAt: "2026-05-03T15:00:00",
      endAt: "2026-05-03T17:00:00",
      ruleSummary:
        "Participants register individually. Judges score performance drafts before admin validation.",
    },
    {
      name: "Campus Singing Idol",
      description:
        "Individual singing event focused on vocal quality, pitch control, and expression.",
      maxParticipants: 35,
      startAt: "2026-05-04T10:00:00",
      endAt: "2026-05-04T12:00:00",
      ruleSummary:
        "Solo participants register with their own student account and receive judge-reviewed scores.",
    },
  ];

  for (const event of demoEvents) {
    const existing = db
      .prepare("SELECT id FROM events WHERE name = ?")
      .get(event.name) as { id: number } | undefined;

    if (!existing) {
      insertEvent.run(
        event.name,
        event.description,
        event.maxParticipants,
        event.startAt,
        event.endAt,
        event.ruleSummary,
      );
    }
  }

  const eventMap = Object.fromEntries(
    (db.prepare("SELECT id, name FROM events").all() as Array<{
      id: number;
      name: string;
    }>).map((row) => [row.name, row.id]),
  );
  const judgeMap = Object.fromEntries(
    (db.prepare("SELECT id, name FROM judges").all() as Array<{
      id: number;
      name: string;
    }>).map((row) => [row.name, row.id]),
  );
  const studentMap = Object.fromEntries(
    (db.prepare("SELECT id, registration_number FROM students").all() as Array<{
      id: number;
      registration_number: string;
    }>).map((row) => [row.registration_number, row.id]),
  );

  const metricSets: Record<string, Array<[number, string, number]>> = {
    "Solo Dance Battle": [
      [1, "Rhythm", 20],
      [2, "Technique", 20],
      [3, "Choreography", 20],
      [4, "Stage presence", 20],
      [5, "Rules compliance", 20],
    ],
    "Campus Singing Idol": [
      [1, "Vocal quality", 25],
      [2, "Pitch control", 25],
      [3, "Expression", 20],
      [4, "Song choice", 15],
      [5, "Stage presence", 15],
    ],
  };
  const countMetrics = db.prepare(
    "SELECT COUNT(*) AS count FROM rubric_metrics WHERE event_id = ?",
  );
  const insertMetric = db.prepare(
    `
      INSERT INTO rubric_metrics (event_id, metric_order, name, weight)
      VALUES (?, ?, ?, ?)
    `,
  );

  for (const [eventName, metrics] of Object.entries(metricSets)) {
    const eventId = eventMap[eventName];

    if (!eventId) {
      continue;
    }

    const existing = countMetrics.get(eventId) as CountRow;

    if (existing.count === 0) {
      for (const metric of metrics) {
        insertMetric.run(eventId, ...metric);
      }
    }
  }

  const rules: Record<string, string[]> = {
    "Solo Dance Battle": [
      "Every participant registers individually and performs one solo routine.",
      "Judges score five metrics before admin validates the result.",
    ],
    "Campus Singing Idol": [
      "Every participant registers individually and performs one solo song.",
      "Admin locks only judge-reviewed score drafts.",
    ],
  };
  const countRules = db.prepare(
    "SELECT COUNT(*) AS count FROM advancement_rules WHERE event_id = ?",
  );
  const insertRule = db.prepare(
    "INSERT INTO advancement_rules (event_id, rule_text) VALUES (?, ?)",
  );

  for (const [eventName, eventRules] of Object.entries(rules)) {
    const eventId = eventMap[eventName];

    if (!eventId) {
      continue;
    }

    const existing = countRules.get(eventId) as CountRow;

    if (existing.count === 0) {
      for (const rule of eventRules) {
        insertRule.run(eventId, rule);
      }
    }
  }

  const assignments: Array<[string, string]> = [
    ["Solo Dance Battle", "Aastha Bhandari"],
    ["Solo Dance Battle", "Sandeep Maharjan"],
    ["Campus Singing Idol", "Aastha Bhandari"],
    ["Campus Singing Idol", "Prabin Oli"],
  ];
  const countAssignment = db.prepare(
    "SELECT COUNT(*) AS count FROM event_judges WHERE event_id = ? AND judge_id = ?",
  );
  const insertAssignment = db.prepare(
    "INSERT INTO event_judges (event_id, judge_id) VALUES (?, ?)",
  );

  for (const [eventName, judgeName] of assignments) {
    const eventId = eventMap[eventName];
    const judgeId = judgeMap[judgeName];

    if (!eventId || !judgeId) {
      continue;
    }

    const existing = countAssignment.get(eventId, judgeId) as CountRow;

    if (existing.count === 0) {
      insertAssignment.run(eventId, judgeId);
    }
  }

  const insertApplication = db.prepare(
    `
      INSERT INTO applications (student_id, event_id, status, team_name, applied_at)
      VALUES (?, ?, ?, NULL, ?)
    `,
  );
  const ensureApplication = (input: {
    registrationNumber: string;
    eventName: string;
    status: ApplicationStatus;
    appliedAt: string;
  }) => {
    const studentId = studentMap[input.registrationNumber];
    const eventId = eventMap[input.eventName];

    if (!studentId || !eventId) {
      return;
    }

    const existing = db
      .prepare(
        `
          SELECT id
          FROM applications
          WHERE student_id = ? AND event_id = ? AND status <> 'withdrawn'
        `,
      )
      .get(studentId, eventId) as { id: number } | undefined;

    if (!existing) {
      insertApplication.run(studentId, eventId, input.status, input.appliedAt);
    }
  };

  [
    {
      registrationNumber: "202300221",
      eventName: "Solo Dance Battle",
      status: "approved" as ApplicationStatus,
      appliedAt: "2026-04-19T09:20:00",
    },
    {
      registrationNumber: "202300188",
      eventName: "Solo Dance Battle",
      status: "pending" as ApplicationStatus,
      appliedAt: "2026-04-19T09:25:00",
    },
    {
      registrationNumber: "202300302",
      eventName: "Campus Singing Idol",
      status: "approved" as ApplicationStatus,
      appliedAt: "2026-04-19T09:30:00",
    },
    {
      registrationNumber: "202300114",
      eventName: "Campus Singing Idol",
      status: "approved" as ApplicationStatus,
      appliedAt: "2026-04-19T09:35:00",
    },
  ].forEach(ensureApplication);

  const insertScore = db.prepare(
    `
      INSERT INTO score_drafts (
        event_id,
        student_id,
        judge_id,
        round_name,
        metric_1,
        metric_2,
        metric_3,
        metric_4,
        metric_5,
        weighted_total,
        status,
        admin_notes,
        validated_at
      ) VALUES (?, ?, ?, 'Round 1', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
  );
  const ensureScore = (input: {
    eventName: string;
    registrationNumber: string;
    judgeName: string;
    metrics: [number, number, number, number, number];
    total: number;
    status: ScoreStatus;
    notes: string;
    validatedAt: string | null;
  }) => {
    const eventId = eventMap[input.eventName];
    const studentId = studentMap[input.registrationNumber];
    const judgeId = judgeMap[input.judgeName];

    if (!eventId || !studentId || !judgeId) {
      return;
    }

    const existing = db
      .prepare(
        `
          SELECT id
          FROM score_drafts
          WHERE event_id = ?
            AND student_id = ?
            AND judge_id = ?
            AND round_name = 'Round 1'
        `,
      )
      .get(eventId, studentId, judgeId) as { id: number } | undefined;

    if (existing) {
      return;
    }

    insertScore.run(
      eventId,
      studentId,
      judgeId,
      ...input.metrics,
      input.total,
      input.status,
      input.notes,
      input.validatedAt,
    );
  };

  [
    {
      eventName: "Solo Dance Battle",
      registrationNumber: "202300221",
      judgeName: "Aastha Bhandari",
      metrics: [9, 9, 9, 10, 9] as [number, number, number, number, number],
      total: 46,
      status: "locked" as ScoreStatus,
      notes: "Validated and locked after admin review.",
      validatedAt: "2026-04-21T12:10:00",
    },
    {
      eventName: "Solo Dance Battle",
      registrationNumber: "202300221",
      judgeName: "Sandeep Maharjan",
      metrics: [8, 9, 9, 9, 9] as [number, number, number, number, number],
      total: 44,
      status: "validated" as ScoreStatus,
      notes: "Admin validated the judge draft. Ready for lock.",
      validatedAt: "2026-04-21T12:15:00",
    },
    {
      eventName: "Campus Singing Idol",
      registrationNumber: "202300302",
      judgeName: "Aastha Bhandari",
      metrics: [9, 9, 8, 8, 9] as [number, number, number, number, number],
      total: 43,
      status: "validated" as ScoreStatus,
      notes: "Admin validated the judge draft. Ready for lock.",
      validatedAt: "2026-04-21T12:25:00",
    },
    {
      eventName: "Campus Singing Idol",
      registrationNumber: "202300114",
      judgeName: "Prabin Oli",
      metrics: [10, 9, 9, 8, 9] as [number, number, number, number, number],
      total: 45,
      status: "locked" as ScoreStatus,
      notes: "Validated and locked after admin review.",
      validatedAt: "2026-04-21T12:35:00",
    },
  ].forEach(ensureScore);
}

function hydrateDatabase(db: DatabaseSync) {
  const judgeCredentials: Array<[string, string, string]> = [
    ["Sandeep Maharjan", "sandeep.judge", "JUDGE1001"],
    ["Aastha Bhandari", "aastha.judge", "JUDGE1002"],
    ["Prabin Oli", "prabin.judge", "JUDGE1003"],
  ];

  for (const credential of judgeCredentials) {
    upsertJudgeCredentials(db, ...credential);
  }

  ensureIndividualTalentEvents(db);
  backfillTeamRosters(db);
}

function seedDatabase(db: DatabaseSync) {
  const existing = db.prepare("SELECT COUNT(*) AS count FROM students").get() as CountRow;

  if (existing.count > 0) {
    return;
  }

  db.exec("BEGIN");

  try {
    const insertStudent = db.prepare(`
      INSERT INTO students (
        name,
        registration_number,
        semester,
        email,
        phone_hash,
        phone_salt
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const students = [
      {
        name: "Nikchaya Lamsal",
        registrationNumber: "202300302",
        semester: "5th Semester",
        email: "nikchaya.lamsal@ems.local",
        phoneNumber: "8436715819",
      },
      {
        name: "Aakriti Sharma",
        registrationNumber: "202300114",
        semester: "6th Semester",
        email: "aakriti.sharma@ems.local",
        phoneNumber: "9811122233",
      },
      {
        name: "Rohan Gurung",
        registrationNumber: "202300221",
        semester: "4th Semester",
        email: "rohan.gurung@ems.local",
        phoneNumber: "9800012345",
      },
      {
        name: "Priya Karki",
        registrationNumber: "202300188",
        semester: "7th Semester",
        email: "priya.karki@ems.local",
        phoneNumber: "9819988877",
      },
      {
        name: "Maya Thapa",
        registrationNumber: "202300245",
        semester: "5th Semester",
        email: "maya.thapa@ems.local",
        phoneNumber: "9800088881",
      },
      {
        name: "Kabir Shrestha",
        registrationNumber: "202300276",
        semester: "6th Semester",
        email: "kabir.shrestha@ems.local",
        phoneNumber: "9800088882",
      },
      {
        name: "Nisha Rai",
        registrationNumber: "202300311",
        semester: "4th Semester",
        email: "nisha.rai@ems.local",
        phoneNumber: "9800088883",
      },
      {
        name: "Aarav Joshi",
        registrationNumber: "202300329",
        semester: "7th Semester",
        email: "aarav.joshi@ems.local",
        phoneNumber: "9800088884",
      },
    ];

    for (const student of students) {
      const { hash, salt } = hashPhoneNumber(student.phoneNumber);
      insertStudent.run(
        student.name,
        student.registrationNumber,
        student.semester,
        student.email,
        hash,
        salt,
      );
    }

    const insertJudge = db.prepare(`
      INSERT INTO judges (
        name,
        expertise,
        username,
        access_code_hash,
        access_code_salt,
        approved
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const judges = [
      {
        name: "Sandeep Maharjan",
        expertise: "Innovation Lab",
        username: "sandeep.judge",
        accessCode: "JUDGE1001",
      },
      {
        name: "Aastha Bhandari",
        expertise: "Design Review",
        username: "aastha.judge",
        accessCode: "JUDGE1002",
      },
      {
        name: "Prabin Oli",
        expertise: "Robotics Club",
        username: "prabin.judge",
        accessCode: "JUDGE1003",
      },
    ];

    for (const judge of judges) {
      const { hash, salt } = hashSecret(judge.accessCode);
      insertJudge.run(
        judge.name,
        judge.expertise,
        judge.username,
        hash,
        salt,
        1,
      );
    }

    const insertEvent = db.prepare(`
      INSERT INTO events (
        name,
        description,
        event_type,
        team_size,
        max_participants,
        status,
        start_at,
        end_at,
        rule_summary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const events = [
      [
        "Solo UI Challenge",
        "Individual design showdown for rapid interface concepts and visual clarity.",
        "individual",
        1,
        60,
        "Open",
        "2026-05-02T09:00:00",
        "2026-05-02T11:00:00",
        "Rules can be attached as text or PDF. Judges score drafts first, then admin validates and locks.",
      ],
      [
        "Innovation Sprint",
        "Team-based product sprint with campus problem solving, pitching, and scoring.",
        "team",
        4,
        12,
        "Open",
        "2026-05-02T12:30:00",
        "2026-05-02T16:00:00",
        "Admin controls event mode, team size, and capacity. Absence means disqualification.",
      ],
      [
        "Solo Dance Battle",
        "Individual dance showcase for stage presence, rhythm, and choreography.",
        "individual",
        1,
        40,
        "Open",
        "2026-05-03T15:00:00",
        "2026-05-03T17:00:00",
        "Participants register individually. Judges score performance drafts before admin validation.",
      ],
      [
        "Campus Singing Idol",
        "Individual singing event focused on vocal quality, pitch control, and expression.",
        "individual",
        1,
        35,
        "Open",
        "2026-05-04T10:00:00",
        "2026-05-04T12:00:00",
        "Solo participants register with their own student account and receive judge-reviewed scores.",
      ],
      [
        "Robo Relay",
        "Hardware and strategy relay with timed checkpoints and strict round completion.",
        "team",
        3,
        10,
        "Open",
        "2026-05-03T10:00:00",
        "2026-05-03T13:00:00",
        "All judges submit before round completion. Admin validates final score drafts.",
      ],
    ] as const;

    for (const event of events) {
      insertEvent.run(...event);
    }

    const studentMap = Object.fromEntries(
      (db.prepare(
        "SELECT id, registration_number FROM students",
      ).all() as Array<{ id: number; registration_number: string }>).map((row) => [
        row.registration_number,
        row.id,
      ]),
    );

    const judgeMap = Object.fromEntries(
      (db.prepare("SELECT id, name FROM judges").all() as Array<{
        id: number;
        name: string;
      }>).map((row) => [row.name, row.id]),
    );

    const eventMap = Object.fromEntries(
      (db.prepare("SELECT id, name FROM events").all() as Array<{
        id: number;
        name: string;
      }>).map((row) => [row.name, row.id]),
    );

    const insertMetric = db.prepare(`
      INSERT INTO rubric_metrics (event_id, metric_order, name, weight)
      VALUES (?, ?, ?, ?)
    `);

    const eventMetrics: Record<string, Array<[number, string, number]>> = {
      "Solo UI Challenge": [
        [1, "Visual clarity", 20],
        [2, "Usability", 20],
        [3, "Originality", 20],
        [4, "Execution", 20],
        [5, "Rules compliance", 20],
      ],
      "Innovation Sprint": [
        [1, "Problem framing", 15],
        [2, "Innovation", 25],
        [3, "Feasibility", 20],
        [4, "Pitch delivery", 20],
        [5, "Team coordination", 20],
      ],
      "Solo Dance Battle": [
        [1, "Rhythm", 20],
        [2, "Technique", 20],
        [3, "Choreography", 20],
        [4, "Stage presence", 20],
        [5, "Rules compliance", 20],
      ],
      "Campus Singing Idol": [
        [1, "Vocal quality", 25],
        [2, "Pitch control", 25],
        [3, "Expression", 20],
        [4, "Song choice", 15],
        [5, "Stage presence", 15],
      ],
      "Robo Relay": [
        [1, "Speed", 25],
        [2, "Reliability", 20],
        [3, "Strategy", 20],
        [4, "Execution", 20],
        [5, "Safety compliance", 15],
      ],
    };

    for (const [eventName, metrics] of Object.entries(eventMetrics)) {
      for (const metric of metrics) {
        insertMetric.run(eventMap[eventName], ...metric);
      }
    }

    const insertRule = db.prepare(`
      INSERT INTO advancement_rules (event_id, rule_text) VALUES (?, ?)
    `);

    const rules: Record<string, string[]> = {
      "Solo UI Challenge": [
        "Judges define the advancement threshold before scoring starts.",
        "Absence in any round is recorded as disqualification.",
      ],
      "Innovation Sprint": [
        "Common advancement criteria are shared across all judges on the event.",
        "Top teams after cumulative scoring move forward unless disqualified.",
      ],
      "Solo Dance Battle": [
        "Every participant registers individually and performs one solo routine.",
        "Judges score five metrics before admin validates the result.",
      ],
      "Campus Singing Idol": [
        "Every participant registers individually and performs one solo song.",
        "Admin locks only judge-reviewed score drafts.",
      ],
      "Robo Relay": [
        "Round completion stays blocked until all assigned judges submit draft scores.",
        "Admin validates each submitted draft before the round is locked.",
      ],
    };

    for (const [eventName, eventRules] of Object.entries(rules)) {
      for (const rule of eventRules) {
        insertRule.run(eventMap[eventName], rule);
      }
    }

    const insertEventJudge = db.prepare(`
      INSERT INTO event_judges (event_id, judge_id) VALUES (?, ?)
    `);

    const assignments: Array<[string, string]> = [
      ["Solo UI Challenge", "Sandeep Maharjan"],
      ["Solo UI Challenge", "Aastha Bhandari"],
      ["Innovation Sprint", "Sandeep Maharjan"],
      ["Innovation Sprint", "Prabin Oli"],
      ["Solo Dance Battle", "Aastha Bhandari"],
      ["Solo Dance Battle", "Sandeep Maharjan"],
      ["Campus Singing Idol", "Aastha Bhandari"],
      ["Campus Singing Idol", "Prabin Oli"],
      ["Robo Relay", "Aastha Bhandari"],
      ["Robo Relay", "Prabin Oli"],
    ];

    for (const [eventName, judgeName] of assignments) {
      insertEventJudge.run(eventMap[eventName], judgeMap[judgeName]);
    }

    const insertApplication = db.prepare(`
      INSERT INTO applications (student_id, event_id, status, team_name, applied_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertTeamMember = db.prepare(`
      INSERT INTO team_members (
        application_id,
        member_order,
        name,
        registration_number,
        role
      ) VALUES (?, ?, ?, ?, ?)
    `);

    const applicationIds: Record<string, number> = {};

    function seedApplication(input: {
      key: string;
      registrationNumber: string;
      eventName: string;
      status: ApplicationStatus;
      teamName: string | null;
      appliedAt: string;
      members?: Array<[string, string | null]>;
    }) {
      const result = insertApplication.run(
        studentMap[input.registrationNumber],
        eventMap[input.eventName],
        input.status,
        input.teamName,
        input.appliedAt,
      );
      const applicationId = Number(result.lastInsertRowid);
      applicationIds[input.key] = applicationId;

      if (input.teamName) {
        const lead = students.find(
          (student) => student.registrationNumber === input.registrationNumber,
        );
        const members: Array<[string, string | null, string]> = [
          [lead?.name ?? input.teamName, input.registrationNumber, "Lead"],
          ...(input.members ?? []).map(
            ([name, registrationNumber]) =>
              [name, registrationNumber, "Member"] as [string, string | null, string],
          ),
        ];

        members.forEach(([name, registrationNumber, role], index) => {
          insertTeamMember.run(applicationId, index + 1, name, registrationNumber, role);
        });
      }
    }

    seedApplication({
      key: "nikchaya-solo",
      registrationNumber: "202300302",
      eventName: "Solo UI Challenge",
      status: "approved",
      teamName: null,
      appliedAt: "2026-04-19T09:00:00",
    });
    seedApplication({
      key: "rohan-dance",
      registrationNumber: "202300221",
      eventName: "Solo Dance Battle",
      status: "approved",
      teamName: null,
      appliedAt: "2026-04-19T09:20:00",
    });
    seedApplication({
      key: "priya-dance",
      registrationNumber: "202300188",
      eventName: "Solo Dance Battle",
      status: "pending",
      teamName: null,
      appliedAt: "2026-04-19T09:25:00",
    });
    seedApplication({
      key: "nikchaya-singing",
      registrationNumber: "202300302",
      eventName: "Campus Singing Idol",
      status: "approved",
      teamName: null,
      appliedAt: "2026-04-19T09:30:00",
    });
    seedApplication({
      key: "aakriti-singing",
      registrationNumber: "202300114",
      eventName: "Campus Singing Idol",
      status: "approved",
      teamName: null,
      appliedAt: "2026-04-19T09:35:00",
    });
    seedApplication({
      key: "pixel-pilots",
      registrationNumber: "202300114",
      eventName: "Innovation Sprint",
      status: "pending",
      teamName: "Pixel Pilots",
      appliedAt: "2026-04-19T09:40:00",
      members: [
        ["Samir Basnet", "202300412"],
        ["Lina Adhikari", "202300413"],
        ["Dev Rana", "202300414"],
      ],
    });
    seedApplication({
      key: "circuit-breakers",
      registrationNumber: "202300221",
      eventName: "Innovation Sprint",
      status: "approved",
      teamName: "Circuit Breakers",
      appliedAt: "2026-04-19T10:15:00",
      members: [
        ["Meera Lama", "202300415"],
        ["Sujal K.C.", "202300416"],
        ["Ankit Tamang", "202300417"],
      ],
    });
    seedApplication({
      key: "torque-three",
      registrationNumber: "202300188",
      eventName: "Robo Relay",
      status: "approved",
      teamName: "Torque Three",
      appliedAt: "2026-04-19T11:00:00",
      members: [
        ["Ritika Bista", "202300418"],
        ["Nabin Poudel", "202300419"],
      ],
    });
    seedApplication({
      key: "relay-lab",
      registrationNumber: "202300114",
      eventName: "Robo Relay",
      status: "waitlisted",
      teamName: "Relay Lab",
      appliedAt: "2026-04-20T08:10:00",
      members: [
        ["Asmita Khadka", "202300420"],
        ["Bibek Singh", "202300421"],
      ],
    });
    seedApplication({
      key: "campus-catalysts",
      registrationNumber: "202300245",
      eventName: "Innovation Sprint",
      status: "approved",
      teamName: "Campus Catalysts",
      appliedAt: "2026-04-20T10:30:00",
      members: [
        ["Ishan Gautam", "202300422"],
        ["Tsering Sherpa", "202300423"],
        ["Riya Magar", "202300424"],
      ],
    });
    seedApplication({
      key: "pitch-pulse",
      registrationNumber: "202300276",
      eventName: "Innovation Sprint",
      status: "approved",
      teamName: "Pitch Pulse",
      appliedAt: "2026-04-20T11:15:00",
      members: [
        ["Monika Shahi", "202300425"],
        ["Sagar Malla", "202300426"],
        ["Pemba Lama", "202300427"],
      ],
    });
    seedApplication({
      key: "byte-bolts",
      registrationNumber: "202300311",
      eventName: "Robo Relay",
      status: "approved",
      teamName: "Byte Bolts",
      appliedAt: "2026-04-20T12:05:00",
      members: [
        ["Anusha Aryal", "202300428"],
        ["Kiran Budhathoki", "202300429"],
      ],
    });
    seedApplication({
      key: "sensor-squad",
      registrationNumber: "202300329",
      eventName: "Robo Relay",
      status: "approved",
      teamName: "Sensor Squad",
      appliedAt: "2026-04-20T12:35:00",
      members: [
        ["Ramesh Thapa", "202300430"],
        ["Diksha Neupane", "202300431"],
      ],
    });

    const insertScore = db.prepare(`
      INSERT INTO score_drafts (
        event_id,
        student_id,
        judge_id,
        round_name,
        metric_1,
        metric_2,
        metric_3,
        metric_4,
        metric_5,
        weighted_total,
        status,
        admin_notes,
        validated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertScore.run(
      eventMap["Solo UI Challenge"],
      studentMap["202300302"],
      judgeMap["Sandeep Maharjan"],
      "Round 1",
      8,
      9,
      8,
      9,
      8,
      42,
      "draft",
      "Judge draft submitted. Pending admin validation before lock.",
      null,
    );
    insertScore.run(
      eventMap["Solo UI Challenge"],
      studentMap["202300302"],
      judgeMap["Aastha Bhandari"],
      "Round 1",
      8,
      8,
      9,
      8,
      9,
      42,
      "validated",
      "Admin validated the draft. Ready for final lock once all drafts are checked.",
      "2026-04-21T12:00:00",
    );
    insertScore.run(
      eventMap["Solo Dance Battle"],
      studentMap["202300221"],
      judgeMap["Aastha Bhandari"],
      "Round 1",
      9,
      9,
      9,
      10,
      9,
      46,
      "locked",
      "Validated and locked after admin review.",
      "2026-04-21T12:10:00",
    );
    insertScore.run(
      eventMap["Solo Dance Battle"],
      studentMap["202300221"],
      judgeMap["Sandeep Maharjan"],
      "Round 1",
      8,
      9,
      9,
      9,
      9,
      44,
      "validated",
      "Admin validated the judge draft. Ready for lock.",
      "2026-04-21T12:15:00",
    );
    insertScore.run(
      eventMap["Campus Singing Idol"],
      studentMap["202300302"],
      judgeMap["Aastha Bhandari"],
      "Round 1",
      9,
      9,
      8,
      8,
      9,
      43,
      "validated",
      "Admin validated the judge draft. Ready for lock.",
      "2026-04-21T12:25:00",
    );
    insertScore.run(
      eventMap["Campus Singing Idol"],
      studentMap["202300114"],
      judgeMap["Prabin Oli"],
      "Round 1",
      10,
      9,
      9,
      8,
      9,
      45,
      "locked",
      "Validated and locked after admin review.",
      "2026-04-21T12:35:00",
    );
    insertScore.run(
      eventMap["Innovation Sprint"],
      studentMap["202300221"],
      judgeMap["Prabin Oli"],
      "Round 1",
      9,
      9,
      8,
      9,
      8,
      43.5,
      "locked",
      "Validated and locked after admin review.",
      "2026-04-21T13:20:00",
    );
    insertScore.run(
      eventMap["Innovation Sprint"],
      studentMap["202300221"],
      judgeMap["Sandeep Maharjan"],
      "Round 1",
      8,
      9,
      8,
      8,
      9,
      42,
      "validated",
      "Final review passed. Waiting for lock.",
      "2026-04-21T13:45:00",
    );
    insertScore.run(
      eventMap["Robo Relay"],
      studentMap["202300188"],
      judgeMap["Aastha Bhandari"],
      "Round 1",
      0,
      0,
      0,
      0,
      0,
      0,
      "disqualified",
      "Participant absent. Disqualified per event rules.",
      "2026-04-21T09:00:00",
    );
    insertScore.run(
      eventMap["Innovation Sprint"],
      studentMap["202300245"],
      judgeMap["Sandeep Maharjan"],
      "Round 1",
      9,
      10,
      9,
      9,
      9,
      46,
      "locked",
      "Validated and locked after admin review.",
      "2026-04-21T14:20:00",
    );
    insertScore.run(
      eventMap["Innovation Sprint"],
      studentMap["202300245"],
      judgeMap["Prabin Oli"],
      "Round 1",
      8,
      9,
      9,
      9,
      9,
      44,
      "validated",
      "Admin validated the judge draft. Ready for lock.",
      "2026-04-21T14:30:00",
    );
    insertScore.run(
      eventMap["Innovation Sprint"],
      studentMap["202300276"],
      judgeMap["Sandeep Maharjan"],
      "Round 1",
      8,
      8,
      8,
      8,
      7,
      39,
      "validated",
      "Admin validated the judge draft. Ready for lock.",
      "2026-04-21T14:40:00",
    );
    insertScore.run(
      eventMap["Innovation Sprint"],
      studentMap["202300276"],
      judgeMap["Prabin Oli"],
      "Round 1",
      8,
      9,
      8,
      8,
      8,
      41,
      "locked",
      "Validated and locked after admin review.",
      "2026-04-21T14:45:00",
    );
    insertScore.run(
      eventMap["Robo Relay"],
      studentMap["202300311"],
      judgeMap["Aastha Bhandari"],
      "Round 1",
      10,
      9,
      9,
      10,
      9,
      47,
      "locked",
      "Validated and locked after admin review.",
      "2026-04-21T15:00:00",
    );
    insertScore.run(
      eventMap["Robo Relay"],
      studentMap["202300311"],
      judgeMap["Prabin Oli"],
      "Round 1",
      9,
      9,
      9,
      9,
      9,
      45,
      "validated",
      "Admin validated the judge draft. Ready for lock.",
      "2026-04-21T15:10:00",
    );
    insertScore.run(
      eventMap["Robo Relay"],
      studentMap["202300329"],
      judgeMap["Aastha Bhandari"],
      "Round 1",
      9,
      8,
      9,
      9,
      8,
      43,
      "validated",
      "Admin validated the judge draft. Ready for lock.",
      "2026-04-21T15:20:00",
    );
    insertScore.run(
      eventMap["Robo Relay"],
      studentMap["202300329"],
      judgeMap["Prabin Oli"],
      "Round 1",
      9,
      9,
      8,
      9,
      9,
      44,
      "draft",
      "Judge draft submitted. Pending admin validation before lock.",
      null,
    );

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function getEventJudges(eventId: number) {
  const db = getDatabase();
  return (db
    .prepare(
      `
        SELECT judges.name
        FROM event_judges
        INNER JOIN judges ON judges.id = event_judges.judge_id
        WHERE event_judges.event_id = ?
          AND judges.approved = 1
        ORDER BY judges.name ASC
      `,
    )
    .all(eventId) as Array<{ name: string }>).map((row) => row.name);
}

function getAdvancementRules(eventId: number) {
  const db = getDatabase();
  return (db
    .prepare(
      "SELECT rule_text FROM advancement_rules WHERE event_id = ? ORDER BY id ASC",
    )
    .all(eventId) as Array<{ rule_text: string }>).map((row) => row.rule_text);
}

function getRubricMetrics(eventId: number) {
  const db = getDatabase();
  return (
    db.prepare(
      `
        SELECT name, weight
        FROM rubric_metrics
        WHERE event_id = ?
        ORDER BY metric_order ASC
      `,
    ).all(eventId) as Array<{ name: string; weight: number }>
  ).map((row) => ({
    name: row.name,
    weight: row.weight,
  }));
}

function getTeamMembersForApplication(applicationId: number | null) {
  if (!applicationId) {
    return [];
  }

  const db = getDatabase();
  return (
    db.prepare(
      `
        SELECT id, name, registration_number, role
        FROM team_members
        WHERE application_id = ?
        ORDER BY member_order ASC
      `,
    ).all(applicationId) as Array<{
      id: number;
      name: string;
      registration_number: string | null;
      role: string;
    }>
  ).map((row) => ({
    id: row.id,
    name: row.name,
    registrationNumber: row.registration_number,
    role: row.role,
  })) satisfies TeamMember[];
}

function backfillTeamRosters(db: DatabaseSync) {
  const teamApplications = db
    .prepare(
      `
        SELECT
          applications.id,
          applications.team_name,
          students.name AS lead_name,
          students.registration_number,
          events.team_size
        FROM applications
        INNER JOIN students ON students.id = applications.student_id
        INNER JOIN events ON events.id = applications.event_id
        WHERE events.event_type = 'team'
      `,
    )
    .all() as Array<{
    id: number;
    team_name: string | null;
    lead_name: string;
    registration_number: string;
    team_size: number;
  }>;

  const countMembers = db.prepare(
    "SELECT COUNT(*) AS count FROM team_members WHERE application_id = ?",
  );
  const insertMember = db.prepare(
    `
      INSERT INTO team_members (
        application_id,
        member_order,
        name,
        registration_number,
        role
      ) VALUES (?, ?, ?, ?, ?)
    `,
  );

  for (const application of teamApplications) {
    const existing = countMembers.get(application.id) as CountRow;

    if (existing.count > 0) {
      continue;
    }

    insertMember.run(
      application.id,
      1,
      application.lead_name,
      application.registration_number,
      "Lead",
    );

    for (let index = 2; index <= application.team_size; index += 1) {
      insertMember.run(
        application.id,
        index,
        `${application.team_name ?? "Team"} Member ${index}`,
        null,
        "Member",
      );
    }
  }
}

function getJudgeByUsername(username: string) {
  const db = getDatabase();
  return db
    .prepare(
      `
        SELECT
          id,
          name,
          expertise,
          approved,
          username,
          access_code_hash,
          access_code_salt
        FROM judges
        WHERE username = ?
      `,
    )
    .get(username) as JudgeRow | undefined;
}

function getAssignedEventsForJudge(judgeId: number) {
  const db = getDatabase();
  return (
    db
    .prepare(
      `
        SELECT events.id, events.name
        FROM event_judges
        INNER JOIN events ON events.id = event_judges.event_id
        WHERE event_judges.judge_id = ?
        ORDER BY events.start_at ASC
      `,
    )
      .all(judgeId) as Array<{ id: number; name: string }>
  ).map((event) => ({
    id: event.id,
    name: event.name,
  }));
}

function toJudgeProfile(judge: JudgeRow) {
  return {
    id: judge.id,
    name: judge.name,
    username: judge.username ?? "",
    expertise: judge.expertise,
  } satisfies JudgeProfile;
}

function getStudentByRegistrationNumber(registrationNumber: string) {
  const db = getDatabase();
  return db
    .prepare(
      `
        SELECT
          id,
          name,
          registration_number,
          semester,
          email,
          phone_hash,
          phone_salt
        FROM students
        WHERE registration_number = ?
      `,
    )
    .get(registrationNumber) as StudentRow | undefined;
}

function getEventById(eventId: number) {
  const db = getDatabase();
  return db
    .prepare(
      `
        SELECT
          id,
          name,
          description,
          event_type,
          team_size,
          max_participants,
          status,
          start_at,
          end_at,
          rule_summary
        FROM events
        WHERE id = ?
      `,
    )
    .get(eventId) as EventRow | undefined;
}

export function authenticateStudent(
  registrationNumber: string,
  phoneNumber: string,
) {
  const student = getStudentByRegistrationNumber(registrationNumber);

  if (!student) {
    return null;
  }

  if (!verifyPhoneNumber(phoneNumber, student.phone_salt, student.phone_hash)) {
    return null;
  }

  return {
    id: student.id,
    name: student.name,
    registrationNumber: student.registration_number,
    semester: student.semester,
    email: student.email,
  } satisfies StudentProfile;
}

export function authenticateJudge(username: string, accessCode: string) {
  const judge = getJudgeByUsername(username);

  if (
    !judge ||
    judge.approved !== 1 ||
    !judge.username ||
    !judge.access_code_salt ||
    !judge.access_code_hash
  ) {
    return null;
  }

  if (!verifySecret(accessCode, judge.access_code_salt, judge.access_code_hash)) {
    return null;
  }

  return toJudgeProfile(judge);
}

export function getHomeData(registrationNumber: string | null) {
  const db = getDatabase();
  const student =
    registrationNumber === null
      ? null
      : (() => {
          const row = getStudentByRegistrationNumber(registrationNumber);

          if (!row) {
            return null;
          }

          return {
            id: row.id,
            name: row.name,
            registrationNumber: row.registration_number,
            semester: row.semester,
            email: row.email,
          } satisfies StudentProfile;
        })();

  const studentId = student?.id ?? null;
  const userApplications = studentId
    ? Object.fromEntries(
        (
          db
            .prepare(
              `
                SELECT event_id, status
                FROM applications
                WHERE student_id = ?
              `,
            )
            .all(studentId) as Array<{ event_id: number; status: ApplicationStatus }>
        ).map((row) => [row.event_id, row.status]),
      )
    : {};

  const events = (
    db.prepare(
      `
        SELECT
          events.id,
          events.name,
          events.description,
          events.event_type,
          events.team_size,
          events.max_participants,
          events.status,
          events.start_at,
          events.end_at,
          events.rule_summary,
          COUNT(applications.id) AS application_count
        FROM events
        LEFT JOIN applications
          ON applications.event_id = events.id
          AND applications.status IN ('pending', 'approved', 'waitlisted')
        GROUP BY events.id
        ORDER BY events.start_at ASC
      `,
    ).all() as Array<
      EventRow & {
        application_count: number;
      }
    >
  ).map((event) => ({
    id: event.id,
    name: event.name,
    description: event.description,
    eventType: event.event_type,
    teamSize: event.team_size,
    maxParticipants: event.max_participants,
    status: event.status,
    startAt: event.start_at,
    endAt: event.end_at,
    ruleSummary: event.rule_summary,
    applicationCount: event.application_count,
    judges: getEventJudges(event.id),
    advancementRules: getAdvancementRules(event.id),
    rubricMetrics: getRubricMetrics(event.id),
    userApplicationStatus:
      userApplications[event.id] === undefined ? null : userApplications[event.id],
  })) satisfies EventCard[];

  const studentApplications = studentId
    ? (db
        .prepare(
          `
            SELECT
              applications.id,
              events.name AS event_name,
              events.event_type AS event_type,
              applications.status,
              applications.team_name,
              applications.applied_at
            FROM applications
            INNER JOIN events ON events.id = applications.event_id
            WHERE applications.student_id = ?
            ORDER BY applications.applied_at DESC
          `,
        )
        .all(studentId) as Array<{
        id: number;
        event_name: string;
        event_type: EventType;
        status: ApplicationStatus;
        team_name: string | null;
        applied_at: string;
      }>).map((row) => ({
        id: row.id,
        eventName: row.event_name,
        eventType: row.event_type,
        status: row.status,
        teamName: row.team_name,
        teamMembers: getTeamMembersForApplication(row.id),
        appliedAt: row.applied_at,
      }))
    : [];

  const studentScores = studentId
    ? (db
        .prepare(
          `
            SELECT
              score_drafts.id,
              events.name AS event_name,
              score_drafts.round_name,
              judges.name AS judge_name,
              score_drafts.status,
              score_drafts.weighted_total,
              score_drafts.admin_notes
            FROM score_drafts
            INNER JOIN events ON events.id = score_drafts.event_id
            INNER JOIN judges ON judges.id = score_drafts.judge_id
            WHERE score_drafts.student_id = ?
            ORDER BY score_drafts.created_at DESC
          `,
        )
        .all(studentId) as Array<{
        id: number;
        event_name: string;
        round_name: string;
        judge_name: string;
        status: ScoreStatus;
        weighted_total: number;
        admin_notes: string;
      }>).map((row) => ({
        id: row.id,
        eventName: row.event_name,
        roundName: row.round_name,
        judgeName: row.judge_name,
        status: row.status,
        weightedTotal: row.weighted_total,
        adminNotes: row.admin_notes,
      }))
    : [];

  const leaderboard = (
    db.prepare(
      `
        SELECT
          events.name AS event_name,
          events.event_type AS event_type,
          applications.id AS application_id,
          COALESCE(applications.team_name, students.name) AS participant_name,
          CASE
            WHEN applications.team_name IS NULL THEN students.registration_number
            ELSE NULL
          END AS registration_number,
          ROUND(AVG(score_drafts.weighted_total), 1) AS score,
          MAX(score_drafts.round_name) AS latest_round
        FROM score_drafts
        INNER JOIN events ON events.id = score_drafts.event_id
        INNER JOIN students ON students.id = score_drafts.student_id
        LEFT JOIN applications
          ON applications.event_id = score_drafts.event_id
          AND applications.student_id = score_drafts.student_id
          AND applications.status <> 'withdrawn'
        WHERE score_drafts.status IN ('validated', 'locked')
        GROUP BY events.id, students.id, applications.id
        ORDER BY score DESC, latest_round DESC
        LIMIT 8
      `,
    ).all() as Array<{
      event_name: string;
      event_type: EventType;
      application_id: number | null;
      participant_name: string;
      registration_number: string | null;
      score: number;
      latest_round: string;
    }>
  ).map((row) => ({
    eventName: row.event_name,
    eventType: row.event_type,
    participantName: row.participant_name,
    registrationNumber: row.registration_number,
    teamMembers: getTeamMembersForApplication(row.application_id),
    score: row.score,
    latestRound: row.latest_round,
  })) satisfies LeaderboardEntry[];

  const totalEvents = db.prepare("SELECT COUNT(*) AS count FROM events").get() as CountRow;
  const totalPendingApplications = db
    .prepare(
      "SELECT COUNT(*) AS count FROM applications WHERE status IN ('pending', 'waitlisted')",
    )
    .get() as CountRow;
  const draftScores = db
    .prepare("SELECT COUNT(*) AS count FROM score_drafts WHERE status = 'draft'")
    .get() as CountRow;
  const approvedJudges = db
    .prepare("SELECT COUNT(*) AS count FROM judges WHERE approved = 1")
    .get() as CountRow;

  const stats: DashboardStat[] = [
    {
      label: "Live events",
      value: String(totalEvents.count),
      detail: "Team and individual events share one control plane.",
    },
    {
      label: "Pending approvals",
      value: String(totalPendingApplications.count),
      detail: "Applications stay pending until admin or judges approve them.",
    },
    {
      label: "Draft scores",
      value: String(draftScores.count),
      detail: "Judges submit drafts first, then admin validates and locks.",
    },
    {
      label: "Approved judges",
      value: String(approvedJudges.count),
      detail: "Every active event is mapped to approved judges only.",
    },
  ];

  return {
    stats,
    student,
    events,
    leaderboard,
    studentApplications,
    studentScores,
  };
}

export function getAdminDashboard() {
  const db = getDatabase();
  const homeData = getHomeData(null);

  const events = (
    db.prepare(
      `
        SELECT
          id,
          name,
          event_type,
          team_size,
          max_participants,
          status,
          start_at,
          end_at
        FROM events
        ORDER BY start_at ASC
      `,
    ).all() as Array<{
      id: number;
      name: string;
      event_type: EventType;
      team_size: number;
      max_participants: number;
      status: string;
      start_at: string;
      end_at: string;
    }>
  ).map((event) => ({
    id: event.id,
    name: event.name,
    eventType: event.event_type,
    teamSize: event.team_size,
    maxParticipants: event.max_participants,
    status: event.status,
    startAt: event.start_at,
    endAt: event.end_at,
    judges: getEventJudges(event.id),
    advancementRules: getAdvancementRules(event.id),
  })) satisfies AdminEventOverview[];

  const judges = (
    db.prepare(
      `
        SELECT id, name, expertise, username
        FROM judges
        WHERE approved = 1
        ORDER BY name ASC
      `,
    ).all() as Array<{
      id: number;
      name: string;
      expertise: string;
      username: string | null;
    }>
  ).map((judge) => ({
    id: judge.id,
    name: judge.name,
    username: judge.username ?? "",
    expertise: judge.expertise,
    assignedEvents: getAssignedEventsForJudge(judge.id),
  })) satisfies AdminJudge[];

  const applications = (
    db.prepare(
      `
        SELECT
          applications.id,
          students.name AS student_name,
          students.registration_number,
          events.name AS event_name,
          events.event_type AS event_type,
          applications.status,
          applications.team_name,
          applications.applied_at
        FROM applications
        INNER JOIN students ON students.id = applications.student_id
        INNER JOIN events ON events.id = applications.event_id
        ORDER BY applications.applied_at DESC
      `,
    ).all() as Array<{
      id: number;
      student_name: string;
      registration_number: string;
      event_name: string;
      event_type: EventType;
      status: ApplicationStatus;
      team_name: string | null;
      applied_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    studentName: row.student_name,
    registrationNumber: row.registration_number,
    eventName: row.event_name,
    eventType: row.event_type,
    status: row.status,
    teamName: row.team_name,
    teamMembers: getTeamMembersForApplication(row.id),
    appliedAt: row.applied_at,
  })) satisfies AdminApplication[];

  const validationQueue = (
    db.prepare(
      `
        SELECT
          score_drafts.id,
          applications.id AS application_id,
          events.name AS event_name,
          events.event_type AS event_type,
          score_drafts.round_name,
          COALESCE(applications.team_name, students.name) AS participant_name,
          CASE
            WHEN applications.team_name IS NULL THEN students.registration_number
            ELSE NULL
          END AS registration_number,
          judges.name AS judge_name,
          score_drafts.weighted_total,
          score_drafts.status,
          score_drafts.admin_notes
        FROM score_drafts
        INNER JOIN events ON events.id = score_drafts.event_id
        INNER JOIN students ON students.id = score_drafts.student_id
        INNER JOIN judges ON judges.id = score_drafts.judge_id
        LEFT JOIN applications
          ON applications.event_id = score_drafts.event_id
          AND applications.student_id = score_drafts.student_id
          AND applications.status <> 'withdrawn'
        ORDER BY
          CASE score_drafts.status
            WHEN 'draft' THEN 0
            WHEN 'validated' THEN 1
            WHEN 'locked' THEN 2
            ELSE 3
          END,
          score_drafts.created_at DESC
      `,
    ).all() as Array<{
      id: number;
      application_id: number | null;
      event_name: string;
      event_type: EventType;
      round_name: string;
      participant_name: string;
      registration_number: string | null;
      judge_name: string;
      weighted_total: number;
      status: ScoreStatus;
      admin_notes: string;
    }>
  ).map((row) => ({
    id: row.id,
    applicationId: row.application_id,
    eventName: row.event_name,
    eventType: row.event_type,
    roundName: row.round_name,
    participantName: row.participant_name,
    registrationNumber: row.registration_number,
    teamMembers: getTeamMembersForApplication(row.application_id),
    judgeName: row.judge_name,
    weightedTotal: row.weighted_total,
    status: row.status,
    adminNotes: row.admin_notes,
  })) satisfies ScoreValidationItem[];

  return {
    stats: homeData.stats,
    events,
    judges,
    leaderboard: homeData.leaderboard,
    applications,
    validationQueue,
  };
}

export function createApplicationForStudent(
  registrationNumber: string,
  eventId: number,
  teamName: string | null,
  teamMembers: TeamRegistrationMember[] = [],
) {
  const db = getDatabase();
  const student = getStudentByRegistrationNumber(registrationNumber);
  const event = getEventById(eventId);

  if (!student || !event) {
    throw new Error("missing-record");
  }

  const existing = db
    .prepare(
      `
        SELECT id
        FROM applications
        WHERE student_id = ? AND event_id = ? AND status <> 'withdrawn'
      `,
    )
    .get(student.id, eventId) as { id: number } | undefined;

  if (existing) {
    throw new Error("already-applied");
  }

  const overlap = db
    .prepare(
      `
        SELECT events.name
        FROM applications
        INNER JOIN events ON events.id = applications.event_id
        WHERE applications.student_id = ?
          AND applications.status IN ('pending', 'approved', 'waitlisted')
          AND events.start_at < ?
          AND events.end_at > ?
        LIMIT 1
      `,
    )
    .get(student.id, event.end_at, event.start_at) as { name: string } | undefined;

  if (overlap) {
    throw new Error("schedule-conflict");
  }

  const activeCount = db
    .prepare(
      `
        SELECT COUNT(*) AS count
        FROM applications
        WHERE event_id = ? AND status IN ('pending', 'approved', 'waitlisted')
      `,
    )
    .get(eventId) as CountRow;

  const status: ApplicationStatus =
    activeCount.count >= event.max_participants ? "waitlisted" : "pending";

  const normalizedTeamName =
    event.event_type === "team"
      ? (teamName?.trim() || `${student.name.split(" ")[0]}'s Team`)
      : null;

  const normalizedTeamMembers =
    event.event_type === "team"
      ? teamMembers
          .map((member) => ({
            name: member.name.trim(),
            registrationNumber: member.registrationNumber?.trim() || null,
          }))
          .filter((member) => member.name.length > 0)
          .slice(0, Math.max(event.team_size - 1, 0))
      : [];

  if (
    event.event_type === "team" &&
    normalizedTeamMembers.length < Math.max(event.team_size - 1, 0)
  ) {
    throw new Error("team-roster-required");
  }

  db.exec("BEGIN");

  try {
    const result = db
      .prepare(
        `
          INSERT INTO applications (
            student_id,
            event_id,
            status,
            team_name,
            applied_at
          ) VALUES (?, ?, ?, ?, datetime('now'))
        `,
      )
      .run(student.id, eventId, status, normalizedTeamName);

    if (event.event_type === "team") {
      const applicationId = Number(result.lastInsertRowid);
      const insertTeamMember = db.prepare(
        `
          INSERT INTO team_members (
            application_id,
            member_order,
            name,
            registration_number,
            role
          ) VALUES (?, ?, ?, ?, ?)
        `,
      );

      insertTeamMember.run(
        applicationId,
        1,
        student.name,
        student.registration_number,
        "Lead",
      );

      normalizedTeamMembers.forEach((member, index) => {
        insertTeamMember.run(
          applicationId,
          index + 2,
          member.name,
          member.registrationNumber,
          "Member",
        );
      });
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  return status;
}

export function updateApplicationStatusById(
  applicationId: number,
  status: Extract<ApplicationStatus, "approved" | "rejected">,
) {
  const db = getDatabase();

  const application = db
    .prepare(
      `
        SELECT
          applications.id,
          applications.event_id,
          applications.status,
          events.max_participants
        FROM applications
        INNER JOIN events ON events.id = applications.event_id
        WHERE applications.id = ?
      `,
    )
    .get(applicationId) as
    | {
        id: number;
        event_id: number;
        status: ApplicationStatus;
        max_participants: number;
      }
    | undefined;

  if (!application) {
    throw new Error("missing-record");
  }

  if (status === "approved") {
    const approvedCount = db
      .prepare(
        `
          SELECT COUNT(*) AS count
          FROM applications
          WHERE event_id = ?
            AND status = 'approved'
            AND id <> ?
        `,
      )
      .get(application.event_id, applicationId) as CountRow;

    if (approvedCount.count >= application.max_participants) {
      throw new Error("event-full");
    }
  }

  db.prepare("UPDATE applications SET status = ? WHERE id = ?").run(
    status,
    applicationId,
  );
}

export function createJudge(input: {
  name: string;
  expertise: string;
  username: string;
  accessCode: string;
}) {
  const db = getDatabase();
  const name = input.name.trim();
  const expertise = input.expertise.trim();
  const username = input.username.trim();
  const accessCode = input.accessCode.trim();

  if (!name || !expertise || !username || accessCode.length < 6) {
    throw new Error("invalid-judge");
  }

  const existing = db
    .prepare("SELECT id, approved FROM judges WHERE username = ?")
    .get(username) as { id: number; approved: number } | undefined;
  const { hash, salt } = hashSecret(accessCode);

  if (existing?.approved === 1) {
    throw new Error("judge-exists");
  }

  if (existing) {
    db.prepare(
      `
        UPDATE judges
        SET name = ?,
            expertise = ?,
            access_code_hash = ?,
            access_code_salt = ?,
            approved = 1
        WHERE id = ?
      `,
    ).run(name, expertise, hash, salt, existing.id);
    return;
  }

  db.prepare(
    `
      INSERT INTO judges (
        name,
        expertise,
        username,
        access_code_hash,
        access_code_salt,
        approved
      ) VALUES (?, ?, ?, ?, ?, 1)
    `,
  ).run(name, expertise, username, hash, salt);
}

export function removeJudgeById(judgeId: number) {
  const db = getDatabase();
  const judge = db
    .prepare("SELECT id FROM judges WHERE id = ? AND approved = 1")
    .get(judgeId) as { id: number } | undefined;

  if (!judge) {
    throw new Error("missing-record");
  }

  db.exec("BEGIN");

  try {
    db.prepare("DELETE FROM event_judges WHERE judge_id = ?").run(judgeId);
    db.prepare("UPDATE judges SET approved = 0 WHERE id = ?").run(judgeId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function assignJudgeToEvent(input: { judgeId: number; eventId: number }) {
  const db = getDatabase();
  const judge = db
    .prepare("SELECT id FROM judges WHERE id = ? AND approved = 1")
    .get(input.judgeId) as { id: number } | undefined;
  const event = db
    .prepare("SELECT id FROM events WHERE id = ?")
    .get(input.eventId) as { id: number } | undefined;

  if (!judge || !event) {
    throw new Error("missing-record");
  }

  const existing = db
    .prepare(
      "SELECT id FROM event_judges WHERE event_id = ? AND judge_id = ?",
    )
    .get(input.eventId, input.judgeId) as { id: number } | undefined;

  if (existing) {
    return;
  }

  db.prepare("INSERT INTO event_judges (event_id, judge_id) VALUES (?, ?)").run(
    input.eventId,
    input.judgeId,
  );
}

export function unassignJudgeFromEvent(input: {
  judgeId: number;
  eventId: number;
}) {
  const db = getDatabase();
  db.prepare("DELETE FROM event_judges WHERE event_id = ? AND judge_id = ?").run(
    input.eventId,
    input.judgeId,
  );
}

export function updateApplicationStatusForJudge(
  judgeUsername: string,
  applicationId: number,
  status: Extract<ApplicationStatus, "approved" | "rejected">,
) {
  const db = getDatabase();
  const judge = getJudgeByUsername(judgeUsername);

  if (!judge || judge.approved !== 1) {
    throw new Error("judge-login-required");
  }

  const application = db
    .prepare(
      `
        SELECT
          applications.id,
          applications.event_id,
          applications.status,
          events.max_participants
        FROM applications
        INNER JOIN events ON events.id = applications.event_id
        INNER JOIN event_judges
          ON event_judges.event_id = applications.event_id
          AND event_judges.judge_id = ?
        WHERE applications.id = ?
      `,
    )
    .get(judge.id, applicationId) as
    | {
        id: number;
        event_id: number;
        status: ApplicationStatus;
        max_participants: number;
      }
    | undefined;

  if (!application) {
    throw new Error("missing-record");
  }

  if (status === "approved") {
    const approvedCount = db
      .prepare(
        `
          SELECT COUNT(*) AS count
          FROM applications
          WHERE event_id = ?
            AND status = 'approved'
            AND id <> ?
        `,
      )
      .get(application.event_id, applicationId) as CountRow;

    if (approvedCount.count >= application.max_participants) {
      throw new Error("event-full");
    }
  }

  db.prepare("UPDATE applications SET status = ? WHERE id = ?").run(
    status,
    applicationId,
  );
}

export function getJudgeDashboard(username: string | null) {
  const db = getDatabase();
  const homeData = getHomeData(null);
  const judgeRow = username ? getJudgeByUsername(username) : undefined;
  const judge =
    judgeRow && judgeRow.approved === 1 && judgeRow.username
      ? toJudgeProfile(judgeRow)
      : null;

  if (!judge) {
    return {
      stats: homeData.stats,
      judge: null,
      events: [],
      reviewQueue: [],
      scoreTargets: [],
      leaderboard: homeData.leaderboard,
    };
  }

  const events = (
    db.prepare(
      `
        SELECT
          events.id,
          events.name,
          events.event_type,
          events.team_size,
          events.max_participants,
          events.status,
          events.start_at,
          events.end_at
        FROM event_judges
        INNER JOIN events ON events.id = event_judges.event_id
        WHERE event_judges.judge_id = ?
        ORDER BY events.start_at ASC
      `,
    ).all(judge.id) as Array<{
      id: number;
      name: string;
      event_type: EventType;
      team_size: number;
      max_participants: number;
      status: string;
      start_at: string;
      end_at: string;
    }>
  ).map((event) => ({
    id: event.id,
    name: event.name,
    eventType: event.event_type,
    teamSize: event.team_size,
    maxParticipants: event.max_participants,
    status: event.status,
    startAt: event.start_at,
    endAt: event.end_at,
  })) satisfies JudgeAssignedEvent[];

  const reviewQueue = (
    db.prepare(
      `
        SELECT
          applications.id,
          students.name AS student_name,
          students.registration_number,
          events.name AS event_name,
          events.event_type AS event_type,
          applications.status,
          applications.team_name,
          applications.applied_at
        FROM event_judges
        INNER JOIN events ON events.id = event_judges.event_id
        INNER JOIN applications ON applications.event_id = events.id
        INNER JOIN students ON students.id = applications.student_id
        WHERE event_judges.judge_id = ?
          AND applications.status <> 'withdrawn'
        ORDER BY
          CASE applications.status
            WHEN 'pending' THEN 0
            WHEN 'waitlisted' THEN 1
            WHEN 'approved' THEN 2
            ELSE 3
          END,
          applications.applied_at DESC
      `,
    ).all(judge.id) as Array<{
      id: number;
      student_name: string;
      registration_number: string;
      event_name: string;
      event_type: EventType;
      status: ApplicationStatus;
      team_name: string | null;
      applied_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    studentName: row.student_name,
    registrationNumber: row.registration_number,
    eventName: row.event_name,
    eventType: row.event_type,
    status: row.status,
    teamName: row.team_name,
    teamMembers: getTeamMembersForApplication(row.id),
    appliedAt: row.applied_at,
  })) satisfies JudgeApplicationReview[];

  const scoreTargets = (
    db.prepare(
      `
        SELECT
          applications.id AS application_id,
          events.id AS event_id,
          events.name AS event_name,
          events.event_type AS event_type,
          students.name AS student_name,
          students.registration_number,
          applications.team_name,
          score_drafts.round_name,
          score_drafts.metric_1,
          score_drafts.metric_2,
          score_drafts.metric_3,
          score_drafts.metric_4,
          score_drafts.metric_5,
          score_drafts.weighted_total,
          score_drafts.status,
          score_drafts.admin_notes
        FROM event_judges
        INNER JOIN events ON events.id = event_judges.event_id
        INNER JOIN applications
          ON applications.event_id = events.id
          AND applications.status = 'approved'
        INNER JOIN students ON students.id = applications.student_id
        LEFT JOIN score_drafts
          ON score_drafts.event_id = events.id
          AND score_drafts.student_id = students.id
          AND score_drafts.judge_id = event_judges.judge_id
          AND score_drafts.round_name = 'Round 1'
        WHERE event_judges.judge_id = ?
        ORDER BY events.start_at ASC, applications.applied_at ASC
      `,
    ).all(judge.id) as Array<{
      application_id: number;
      event_id: number;
      event_name: string;
      event_type: EventType;
      student_name: string;
      registration_number: string;
      team_name: string | null;
      round_name: string | null;
      metric_1: number | null;
      metric_2: number | null;
      metric_3: number | null;
      metric_4: number | null;
      metric_5: number | null;
      weighted_total: number | null;
      status: ScoreStatus | null;
      admin_notes: string | null;
    }>
  ).map((row) => ({
    applicationId: row.application_id,
    eventId: row.event_id,
    eventName: row.event_name,
    eventType: row.event_type,
    participantName: row.team_name ?? row.student_name,
    registrationNumber: row.team_name ? null : row.registration_number,
    teamName: row.team_name,
    teamMembers: getTeamMembersForApplication(row.application_id),
    roundName: row.round_name ?? "Round 1",
    rubricMetrics: getRubricMetrics(row.event_id),
    metric1: row.metric_1 ?? 0,
    metric2: row.metric_2 ?? 0,
    metric3: row.metric_3 ?? 0,
    metric4: row.metric_4 ?? 0,
    metric5: row.metric_5 ?? 0,
    weightedTotal: row.weighted_total,
    scoreStatus: row.status,
    adminNotes: row.admin_notes,
  })) satisfies JudgeScoreTarget[];

  return {
    stats: homeData.stats,
    judge,
    events,
    reviewQueue,
    scoreTargets,
    leaderboard: homeData.leaderboard,
  };
}

function normalizeMetric(value: number) {
  if (Number.isNaN(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 10);
}

export function submitJudgeScoreDraft(input: {
  judgeUsername: string;
  applicationId: number;
  roundName: string;
  metrics: [number, number, number, number, number];
}) {
  const db = getDatabase();
  const judge = getJudgeByUsername(input.judgeUsername);

  if (!judge || judge.approved !== 1) {
    throw new Error("judge-login-required");
  }

  const application = db
    .prepare(
      `
        SELECT
          applications.id,
          applications.event_id,
          applications.student_id,
          applications.status
        FROM applications
        INNER JOIN event_judges
          ON event_judges.event_id = applications.event_id
          AND event_judges.judge_id = ?
        WHERE applications.id = ?
      `,
    )
    .get(judge.id, input.applicationId) as
    | {
        id: number;
        event_id: number;
        student_id: number;
        status: ApplicationStatus;
      }
    | undefined;

  if (!application) {
    throw new Error("missing-record");
  }

  if (application.status !== "approved") {
    throw new Error("application-not-approved");
  }

  const roundName = input.roundName.trim() || "Round 1";
  const [metric1, metric2, metric3, metric4, metric5] =
    input.metrics.map(normalizeMetric) as [number, number, number, number, number];
  const weightedTotal = [metric1, metric2, metric3, metric4, metric5].reduce(
    (total, metric) => total + metric,
    0,
  );
  const existing = db
    .prepare(
      `
        SELECT id, status
        FROM score_drafts
        WHERE event_id = ?
          AND student_id = ?
          AND judge_id = ?
          AND round_name = ?
      `,
    )
    .get(application.event_id, application.student_id, judge.id, roundName) as
    | { id: number; status: ScoreStatus }
    | undefined;

  if (existing?.status === "locked") {
    throw new Error("score-locked");
  }

  if (existing) {
    db.prepare(
      `
        UPDATE score_drafts
        SET metric_1 = ?,
            metric_2 = ?,
            metric_3 = ?,
            metric_4 = ?,
            metric_5 = ?,
            weighted_total = ?,
            status = 'draft',
            admin_notes = 'Judge updated the draft. Pending admin validation.',
            validated_at = NULL
        WHERE id = ?
      `,
    ).run(
      metric1,
      metric2,
      metric3,
      metric4,
      metric5,
      weightedTotal,
      existing.id,
    );
    return;
  }

  db.prepare(
    `
      INSERT INTO score_drafts (
        event_id,
        student_id,
        judge_id,
        round_name,
        metric_1,
        metric_2,
        metric_3,
        metric_4,
        metric_5,
        weighted_total,
        status,
        admin_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)
    `,
  ).run(
    application.event_id,
    application.student_id,
    judge.id,
    roundName,
    metric1,
    metric2,
    metric3,
    metric4,
    metric5,
    weightedTotal,
    "Judge draft submitted. Pending admin validation before lock.",
  );
}

export function createEvent(input: {
  name: string;
  description: string;
  eventType: EventType;
  teamSize: number;
  maxParticipants: number;
  startAt: string;
  endAt: string;
  ruleSummary: string;
}) {
  const db = getDatabase();
  const teamSize = input.eventType === "team" ? Math.max(input.teamSize, 2) : 1;
  const maxParticipants = Math.max(input.maxParticipants, 1);

  if (!input.name.trim() || !input.description.trim() || !input.ruleSummary.trim()) {
    throw new Error("invalid-event");
  }

  if (!input.startAt || !input.endAt || input.startAt >= input.endAt) {
    throw new Error("invalid-schedule");
  }

  const result = db
    .prepare(
      `
        INSERT INTO events (
          name,
          description,
          event_type,
          team_size,
          max_participants,
          status,
          start_at,
          end_at,
          rule_summary
        ) VALUES (?, ?, ?, ?, ?, 'Open', ?, ?, ?)
      `,
    )
    .run(
      input.name.trim(),
      input.description.trim(),
      input.eventType,
      teamSize,
      maxParticipants,
      input.startAt,
      input.endAt,
      input.ruleSummary.trim(),
    );

  const eventId = Number(result.lastInsertRowid);
  const defaultMetrics = [
    "Execution",
    "Creativity",
    "Clarity",
    "Impact",
    "Rules compliance",
  ];
  const insertMetric = db.prepare(
    `
      INSERT INTO rubric_metrics (event_id, metric_order, name, weight)
      VALUES (?, ?, ?, ?)
    `,
  );

  defaultMetrics.forEach((metric, index) => {
    insertMetric.run(eventId, index + 1, metric, 20);
  });

  db.prepare(
    `
      INSERT INTO advancement_rules (event_id, rule_text) VALUES (?, ?)
    `,
  ).run(
    eventId,
    "Judges will finalize the shared advancement criteria before scoring starts. Absence means disqualification.",
  );
}

export function validateScoreDraftById(draftId: number) {
  const db = getDatabase();
  db.prepare(
    `
      UPDATE score_drafts
      SET status = 'validated',
          validated_at = datetime('now'),
          admin_notes = 'Admin validated the judge draft. Ready for lock.'
      WHERE id = ? AND status = 'draft'
    `,
  ).run(draftId);
}

export function lockScoreDraftById(draftId: number) {
  const db = getDatabase();
  db.prepare(
    `
      UPDATE score_drafts
      SET status = 'locked',
          validated_at = COALESCE(validated_at, datetime('now')),
          admin_notes = 'Admin locked the validated score draft.'
      WHERE id = ? AND status IN ('draft', 'validated')
    `,
  ).run(draftId);
}
