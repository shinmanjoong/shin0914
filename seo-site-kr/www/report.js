// 샘플 리포트: 지어낸 가게 페이지를 첫 화면과 같은 점검 규칙으로 그 자리에서 점검한다.
UI.showReport(document.getElementById("report"), PageCheck.analyze(UI.SAMPLE), true);
document.getElementById("report-source").textContent = UI.SAMPLE;
