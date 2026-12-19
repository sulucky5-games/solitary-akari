# Play Store Release Guide — 혼자쟁이 전구 놓기 (Solitary Akari)

## 앱 식별 정보
- **앱 이름 (KR)**: 혼자쟁이 전구 놓기
- **앱 이름 (EN)**: Solitary Akari
- **패키지명**: `com.axiomtrine.game.honjaakari`
- **초기 버전**: `versionCode = 1`, `versionName = "1.0.0"`
- **SDK 규격**: `minSdk = 24`, `compileSdk = 36`, `targetSdk = 36`

## 릴리즈 빌드 절차
1. `android/admob.properties`에 실제 AdMob 앱 ID 및 광고 단위 ID 설정 (미설정 시 Google 공식 테스트 ID 자동 사용).
2. 릴리즈 빌드 실행:
   ```bash
   python scripts/build-release.py
   ```
3. 산출물 확인 (`dist/`):
   - `dist/HonjaAkari-v1.0.0-release.aab` (Google Play Console 업로드용)
   - `dist/HonjaAkari-v1.0.0-release.apk` (기기 직접 테스트용)

## 보안 체크리스트
- `android/keystore.properties`, `android/auto-release-keystore.jks`, `android/admob.properties`, `android/local.properties`는 절대 Git에 커밋하지 않습니다.
- `dist/*.apk`, `dist/*.aab`는 `.gitignore`에 의해 제외되며, 새 빌드 시 이전 버전 파일이 자동 삭제됩니다.

## 스토어 등록 자산
- 메타데이터: `STORE_LISTING.md` 및 `store-metadata/store_*.properties` (11개 국어)
- 개인정보처리방침: `privacy.html`
- 아이콘: `icons/icon-512.png` (512×512 PNG)
