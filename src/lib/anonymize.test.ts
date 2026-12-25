import { describe, expect, it } from "vitest";
import { planNameRemoval } from "./anonymize";

const post = (id: string, studentName: string) => ({ id, studentName });

describe("planNameRemoval", () => {
  it("replaces each name with a numbered label in order of appearance", () => {
    expect(planNameRemoval([post("a", "하늘"), post("b", "바다")])).toEqual([
      { id: "a", studentName: "학생 1" },
      { id: "b", studentName: "학생 2" },
    ]);
  });

  it("gives posts by the same student the same label", () => {
    expect(
      planNameRemoval([post("a", "하늘"), post("b", "바다"), post("c", " 하늘 ")]).map(
        (change) => change.studentName,
      ),
    ).toEqual(["학생 1", "학생 2", "학생 1"]);
  });

  it("leaves already replaced labels alone and does not reuse their numbers", () => {
    expect(planNameRemoval([post("a", "학생 1"), post("b", "바다")])).toEqual([
      { id: "b", studentName: "학생 2" },
    ]);
  });
});
