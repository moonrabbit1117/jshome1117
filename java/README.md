# jshome1117 / java

대문페이지 + 로그인 + GitHub 이슈(학습 기록) 서버. JDK 11 이상 필요.

## 실행
- IntelliJ / Eclipse / VS Code: 폴더를 Maven 프로젝트로 열고 `src/main/java/com/jshome1117/Main.java`의 main을 Run
- 터미널: `mvn compile exec:java`
- 단독 실행 파일: `mvn package` 후 `java -jar target/jshome1117.jar`

실행하면 브라우저가 열리며 http://localhost:8080 에서 index.html이 보입니다.
계정과 저장소 설정은 `src/main/resources/config.properties`에서 바꿉니다.
