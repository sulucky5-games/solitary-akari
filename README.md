# 혼자쟁이 전구 놓기 (Solitary Akari)

**혼자쟁이 전구 놓기 (Solitary Akari)**는 일본 정통 빛 논리 퍼즐 **아카리(Akari / Light Up)**를 현대적인 **Warm Midnight & Golden Lamp Glow** 감성으로 재해석한 오프라인 모바일·웹 퍼즐 게임입니다.

## 주요 특징
- **1,000 단계 검증된 스테이지 도전 (`#modal-stages`)**
  - Ch.1 입문 (1–200): `5×5`
  - Ch.2 초급 (201–450): `6×6`
  - Ch.3 중급 (451–750): `7×7`
  - Ch.4 고급·마스터 (751–1000): `8×8`
  - 결정론적 시드 PRNG(`mulberry32`)로 100% 해법이 보장되는 퍼즐을 즉시 생성하며, 3대 규칙을 만족하는 모든 유효한 배치를 정답으로 인정합니다.
- **오늘의 도전 (`#modal-daily`)**: 매일 새로운 아카리 퍼즐과 월별 캘린더, 연속 클리어 스트릭 및 자동 저장·이어하기 지원.
- **자유 플레이 (`#modal-free`)**: `5×5`, `6×6`, `7×7`, `8×8` 크기를 자유롭게 선택해 무제한 플레이.
- **실시간 3대 규칙 검증 & 스마트 도구**:
  - 전구 빛줄기 황금빛 실시간 조명
  - 전구 충돌(같은 가로·세로 직선) 즉시 빨간색 경고
  - 벽 숫자(`0..4`) 조건 달성 시 초록색, 초과 시 빨간색 표시
  - 순환 탭(`빈 칸 → 💡 → ✕`), 전구 전용, 금지 표시 전용 모드
  - 실행취소(Undo), 스마트 힌트(Hint), 초기화(Reset), 타이머, 이동 횟수 카운터
- **11개 국어 & 3종 테마**: `ko`, `en`, `ja`, `zh`, `es`, `pt`, `fr`, `de`, `hi`, `id`, `ru` 및 Dark / Light / Warm Sepia 테마 지원.
- **100% 오프라인 PWA & Android 래퍼**: Service Worker 캐싱 + Android WebView (`com.axiomtrine.game.honjaakari`, `compileSdk 36`, `targetSdk 36`).

## 프로젝트 구조
- `index.html`, `css/style.css`, `js/` — 메인 웹앱 및 아카리 퍼즐 엔진
- `icons/` — `honja-akari-child.svg`, `icon-192.png`, `icon-512.png`
- `android/` — Android 앱 프로젝트 (`com.axiomtrine.game.honjaakari`)
- `scripts/` — `build-icons.py`, `sync-android-assets.py`, `build-release.py`
- `store-metadata/` — 11개 국어 스토어 등록 메타데이터

## 빌드 및 동기화
```bash
# 아이콘 재생성
python scripts/build-icons.py

# 웹 자산을 Android assets/www/에 동기화
python scripts/sync-android-assets.py

# 서명된 Release AAB / APK 빌드 (dist/HonjaAkari-v1.0.0-release.*)
python scripts/build-release.py
```
