/*
 * AI 비서실 대시보드 설정 — 공개 값만 둔다. RELAY_SHARED_KEY 등 비밀값 절대 금지.
 * GOOGLE_CLIENT_ID: Google Cloud > API 및 서비스 > 사용자 인증 정보 > OAuth 클라이언트 ID(웹 애플리케이션)
 * RELAY_BASE_URL:    Render에 배포한 릴레이 서비스 주소 (끝에 / 없이)
 *                    서비스 이름을 ai-office-relay로 만들면 아래 주소가 그대로 맞는다.
 *                    다른 이름이면 Render 대시보드의 실제 URL로 바꿔 주세요.
 */
window.APP_CONFIG = {
  GOOGLE_CLIENT_ID: "1084891395290-19ifbai3bb4ou1ltsnis74l6tagrtnhs.apps.googleusercontent.com",
  RELAY_BASE_URL: "https://ai-office-relay-yhrs.onrender.com",
  POLL_INTERVAL_MS: 26000
};
