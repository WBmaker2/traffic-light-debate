import { useEffect, useMemo, useState } from "react";
import { Send } from "lucide-react";
import { calculateStats } from "../lib/stats";
import { getDebateRepository } from "../services/debateRepository";
import { useRealtimeValue } from "../hooks/useRealtimeValue";
import { GaugeBar } from "./GaugeBar";
import type { DebatePost, DebateRoom, Stance } from "../types";

const ALIAS_KEY = "debate-student-alias";
// Earlier versions remembered the student's real name under this key.
const LEGACY_NAME_KEY = "debate-student-name";

type StudentRoomProps = {
  roomId: string;
};

const stanceOptions: Array<{ value: Stance; label: string; description: string }> = [
  { value: "agree", label: "찬성", description: "초록 포스트잇" },
  { value: "disagree", label: "반대", description: "빨간 포스트잇" },
  { value: "neutral", label: "중립", description: "노란 포스트잇" },
];

export function StudentRoom({ roomId }: StudentRoomProps) {
  const repo = useMemo(() => getDebateRepository(), []);
  const room = useRealtimeValue<DebateRoom | null | undefined>(
    undefined,
    (onValue) => repo.subscribeRoom(roomId, onValue),
    [repo, roomId],
  );
  const posts = useRealtimeValue<DebatePost[]>(
    [],
    (onValue) => repo.subscribePosts(roomId, onValue),
    [repo, roomId],
  );
  const [studentName, setStudentName] = useState(() => localStorage.getItem(ALIAS_KEY) ?? "");
  const [stance, setStance] = useState<Stance>("agree");
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const stats = useMemo(() => calculateStats(posts), [posts]);

  useEffect(() => {
    localStorage.removeItem(LEGACY_NAME_KEY);
  }, []);

  if (room === undefined) {
    return <main className="page page--center">토론방을 불러오고 있습니다...</main>;
  }

  if (room === null || room.status !== "open") {
    return (
      <main className="student-shell student-shell--room">
        <section className="student-card student-card--wide">
          <p className="closed-notice">이 토론은 제출이 마감되었습니다.</p>
          <p>선생님이 토론을 다시 열면 이 화면을 새로고침해 주세요.</p>
        </section>
      </main>
    );
  }

  async function handleSubmit() {
    if (!studentName.trim() || !reason.trim()) {
      setError("번호(또는 별명)와 근거를 모두 입력해 주세요.");
      return;
    }

    try {
      await repo.addPost(roomId, {
        studentName,
        stance,
        reason,
        clientId: getClientId(),
      });
      localStorage.setItem(ALIAS_KEY, studentName);
      setReason("");
      setSubmitted(true);
      setError("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "의견을 제출하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    }
  }

  return (
    <main className="student-shell student-shell--room">
      <section className="student-card student-card--wide">
        <p className="eyebrow">세션 코드 {room.sessionCode}</p>
        <h1>{room.topic}</h1>
        <GaugeBar stats={stats} compact />

        <form
          className="student-form"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          <label>
            번호 또는 별명
            <input
              value={studentName}
              onChange={(event) => setStudentName(event.target.value)}
              placeholder="예: 7번, 파란고래"
              maxLength={20}
              aria-describedby="alias-hint"
              required
            />
          </label>
          <p id="alias-hint" className="field-hint">
            진짜 이름은 쓰지 마세요. 선생님이 정해 준 번호나 별명을 써 주세요.
          </p>

          <fieldset>
            <legend>내 생각 선택</legend>
            <div className="stance-options">
              {stanceOptions.map((option) => (
                <button
                  key={option.value}
                  className={`stance-button stance-button--${option.value} ${
                    stance === option.value ? "is-active" : ""
                  }`}
                  type="button"
                  aria-pressed={stance === option.value}
                  onClick={() => setStance(option.value)}
                >
                  <strong>{option.label}</strong>
                  <span>{option.description}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <label>
            근거
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="왜 그렇게 생각하나요?"
              rows={5}
              required
            />
          </label>

          {error ? <p className="form-error">{error}</p> : null}
          {submitted ? <p className="form-success">의견을 제출했습니다.</p> : null}

          <button className="primary-button" type="submit">
            <Send size={18} aria-hidden="true" /> 의견 제출
          </button>
        </form>
      </section>
    </main>
  );
}

function getClientId(): string {
  const key = "debate-client-id";
  const existing = localStorage.getItem(key);
  if (existing) {
    return existing;
  }
  const next = crypto.randomUUID();
  localStorage.setItem(key, next);
  return next;
}
