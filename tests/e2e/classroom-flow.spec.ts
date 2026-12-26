import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await resetDemoStorage(page);
});

test("teacher checks the classroom flow, students post all stances, and exports work", async ({
  page,
}) => {
  const topic = `E2E 토론 ${Date.now()}`;
  const agreeReason = "수업 시간에는 서로의 의견을 더 잘 들을 수 있어야 합니다.";
  const disagreeReason = "스스로 약속을 정하면 책임감을 기를 수 있습니다.";
  const neutralReason = "학년과 상황에 따라 기준을 다르게 정해야 합니다.";

  await page.goto("/teacher");
  await expect(page.getByRole("heading", { name: "토론 세션을 만들고, 수업 기록을 관리합니다." })).toBeVisible();

  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page.getByRole("heading", { name: "데모 교사로 토론방을 관리합니다." })).toBeVisible();
  await page.getByRole("button", { name: "데모로 계속하기" }).click();
  await expect(page.getByRole("heading", { name: "토론 세션을 만들고, 수업 기록을 관리합니다." })).toBeVisible();
  await expect(page.getByRole("region", { name: "수업 전 점검" })).toBeVisible();
  await expect(page.getByText("Google 로그인 상태")).toBeVisible();
  await expect(page.getByText("Firebase 연결 상태")).toBeVisible();
  await expect(page.getByText("세션 코드/QR 표시 상태")).toBeVisible();
  await expect(page.getByText("백업 가능 상태")).toBeVisible();

  await page.getByLabel("토론 주제").fill(topic);
  await page.getByLabel("수업명 또는 학급").fill("6학년 사회 E2E");
  await page.getByLabel("메모").fill("자동 테스트 세션");
  await page.getByRole("button", { name: "세션 생성" }).click();

  await expect(page.getByRole("heading", { name: topic })).toBeVisible();
  await expect(page.getByLabel("학생 입장 QR 코드")).toBeVisible();

  const teacherRoomPath = new URL(page.url()).pathname;
  const roomId = teacherRoomPath.split("/").filter(Boolean).pop();
  expect(roomId).toBeTruthy();

  const sessionCodeLine = await page.locator(".room-header__title").getByText(/세션 코드 TL-\d{4}/).innerText();
  const sessionCode = sessionCodeLine.match(/TL-\d{4}/)?.[0];
  expect(sessionCode).toBeTruthy();

  await expect(page.getByRole("button", { name: "PDF" })).toBeVisible();
  await expect(page.getByRole("button", { name: "JSON" })).toBeVisible();
  await expect(page.getByRole("button", { name: "백업" })).toBeVisible();

  await expectDownloadName(page, "JSON", /\.json$/);
  await expectDownloadName(page, "PDF", /\.pdf$/);
  await expectDownloadName(page, "백업", /backup.*\.json$/);

  await page.goto("/student");
  await page.getByLabel("세션 코드").fill(sessionCode!);
  await page.getByRole("button", { name: "입장하기" }).click();
  await expect(page).toHaveURL(new RegExp(`/student/rooms/${roomId}$`));
  await expect(page.getByRole("heading", { name: topic })).toBeVisible();

  await submitOpinion(page, {
    name: "하늘",
    stance: "찬성",
    reason: agreeReason,
  });

  await page.goto("/teacher");
  const preflight = page.getByRole("region", { name: "수업 전 점검" });
  await expect(preflight).toBeVisible();
  await expect(preflight.getByText(sessionCode!, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "학생 입장 테스트" }).click();
  await expect(page).toHaveURL(new RegExp(`/join/${sessionCode}$`));
  await page.getByRole("button", { name: "입장하기" }).click();
  await expect(page).toHaveURL(new RegExp(`/student/rooms/${roomId}$`));

  await submitOpinion(page, {
    name: "바다",
    stance: "반대",
    reason: disagreeReason,
  });
  await submitOpinion(page, {
    name: "나무",
    stance: "중립",
    reason: neutralReason,
  });
  await expect(page.locator(".gauge").first()).toHaveAttribute(
    "aria-label",
    "찬성 33%, 반대 33%, 중립 33%",
  );

  await page.goto(`/teacher/rooms/${roomId}`);
  await expect(page.getByText(agreeReason)).toBeVisible();
  await expect(page.getByText(disagreeReason)).toBeVisible();
  await expect(page.getByText(neutralReason)).toBeVisible();
  await expect(page.getByText("하늘")).toBeVisible();
  await expect(page.getByText("바다")).toBeVisible();
  await expect(page.getByText("나무")).toBeVisible();
  await expect(page.getByLabel("찬성 33%, 반대 33%, 중립 33%")).toBeVisible();
  await expect(page.locator(".room-header__title").getByText("의견 3개")).toBeVisible();

  await page.getByRole("button", { name: "제출 마감" }).click();
  await expect(page.getByText("닫힘")).toBeVisible();

  await page.goto(`/student/rooms/${roomId}`);
  await expect(page.getByText("이 토론은 제출이 마감되었습니다.")).toBeVisible();
  await expect(page.getByRole("button", { name: "의견 제출" })).toHaveCount(0);
});

test("teacher can create a database backup and preview restore from backup history", async ({
  page,
}) => {
  await page.goto("/teacher");
  await expect(page.getByText("아직 저장된 DB 백업 기록이 없습니다.")).toBeVisible();

  await page.getByRole("button", { name: "전체 DB 백업" }).click();

  await expect(
    page.locator(".backup-history").getByText("최근 백업 1개", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("세션 2개 · 의견 5개")).toBeVisible();

  await page.locator(".backup-history").getByRole("button", { name: "복원" }).click();
  await expect(page.getByRole("dialog", { name: "백업 복원 미리보기" })).toBeVisible();
  await expect(page.getByText("세션 2개, 의견 5개를 새 세션으로 복원합니다.")).toBeVisible();

  await page.getByRole("button", { name: "새 세션으로 복원" }).click();
  await expect(page.getByText("4개 세션")).toBeVisible();
});

async function resetDemoStorage(page: Page): Promise<void> {
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.clear();
  });
}

async function submitOpinion(
  page: Page,
  opinion: { name: string; stance: "찬성" | "반대" | "중립"; reason: string },
): Promise<void> {
  await page.getByLabel("이름").fill(opinion.name);
  await page.getByRole("button", { name: new RegExp(opinion.stance) }).click();
  await page.getByLabel("근거").fill(opinion.reason);
  await page.getByRole("button", { name: "의견 제출" }).click();
  await expect(page.getByText("의견을 제출했습니다.")).toBeVisible();
}

async function expectDownloadName(
  page: Page,
  buttonName: string,
  fileNamePattern: RegExp,
): Promise<void> {
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: buttonName, exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(fileNamePattern);
}
