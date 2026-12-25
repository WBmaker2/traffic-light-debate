import type { DebatePost } from "../types";

const LABEL_PATTERN = /^학생 (\d+)$/;

export type NameChange = Pick<DebatePost, "id" | "studentName">;

/**
 * Plans how to replace the names stored in one room with numbered labels.
 * The same name keeps the same label, so a teacher can still tell which
 * opinions came from one student. Posts that already carry a label are skipped.
 */
export function planNameRemoval(posts: NameChange[]): NameChange[] {
  const usedNumbers = new Set(
    posts.flatMap((post) => {
      const match = LABEL_PATTERN.exec(post.studentName);
      return match ? [Number(match[1])] : [];
    }),
  );
  const labels = new Map<string, string>();
  let nextNumber = 1;

  return posts
    .filter((post) => !LABEL_PATTERN.test(post.studentName))
    .map((post) => {
      const name = post.studentName.trim();
      let label = labels.get(name);
      if (!label) {
        while (usedNumbers.has(nextNumber)) nextNumber += 1;
        label = `학생 ${nextNumber}`;
        nextNumber += 1;
        labels.set(name, label);
      }
      return { id: post.id, studentName: label };
    });
}
