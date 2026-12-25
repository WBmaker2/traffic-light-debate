import fs from "node:fs";
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import type { Firestore } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { DebateRepository } from "../../src/services/debateRepository";
import type { DebateRoom, TeacherUser } from "../../src/types";

// Runs the real Firebase repository against the emulator with firestore.rules
// applied, so a rule change that breaks an app query fails here.
const services = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("../../src/services/firebase", () => ({
  getFirebaseServices: () => services.current,
}));

const OWNER: TeacherUser = { uid: "teacher-a", email: null, displayName: null, photoURL: null };

let testEnv: RulesTestEnvironment;

async function repositoryFor(db: unknown): Promise<DebateRepository> {
  vi.resetModules();
  services.current = { db: db as Firestore };
  const module = await import("../../src/services/debateRepository");
  return module.getDebateRepository();
}

const teacherRepository = () =>
  repositoryFor(testEnv.authenticatedContext(OWNER.uid).firestore());
const studentRepository = () => repositoryFor(testEnv.unauthenticatedContext().firestore());

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-traffic-light-debate-repository",
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: fs.readFileSync("firestore.rules", "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("Firebase repository under the security rules", () => {
  it("runs a session from creation to closing without exposing it afterwards", async () => {
    const teacher = await teacherRepository();
    const student = await studentRepository();

    const room = await teacher.createRoom(OWNER, { topic: "토론 주제" });
    const joined = await student.findRoomBySessionCode(room.sessionCode);
    expect(joined?.id).toBe(room.id);

    await student.addPost(room.id, { studentName: "7번", stance: "agree", reason: "근거" });

    const seen: Array<DebateRoom | null> = [];
    const stop = student.subscribeRoom(room.id, (value) => seen.push(value));
    await vi.waitFor(() => expect(seen.at(-1)?.status).toBe("open"), 5000);

    await teacher.updateRoomStatus(room.id, "closed");
    await vi.waitFor(() => expect(seen.at(-1)).toBeNull(), 5000);
    stop();

    await expect(student.findRoomBySessionCode(room.sessionCode)).rejects.toThrow("마감");
    await expect(
      student.addPost(room.id, { studentName: "7번", stance: "agree", reason: "근거" }),
    ).rejects.toThrow("마감");
    expect((await teacher.getRoomWithPosts(room.id)).posts).toHaveLength(1);
  });

  it("replaces stored names in every room the teacher owns, including deleted ones", async () => {
    const teacher = await teacherRepository();
    const student = await studentRepository();
    const rooms = [
      await teacher.createRoom(OWNER, { topic: "진행 중" }),
      await teacher.createRoom(OWNER, { topic: "삭제됨" }),
    ];
    for (const room of rooms) {
      await student.addPost(room.id, { studentName: "하늘", stance: "agree", reason: "근거" });
    }
    await teacher.updateRoomStatus(rooms[1].id, "deleted");

    expect(await teacher.removeStoredNames(OWNER.uid)).toBe(2);

    for (const room of rooms) {
      const { posts } = await teacher.getRoomWithPosts(room.id);
      expect(posts.map((post) => post.studentName)).toEqual(["학생 1"]);
    }
    expect(await teacher.removeStoredNames(OWNER.uid)).toBe(0);
  });
});
