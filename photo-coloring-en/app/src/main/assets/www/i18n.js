/* Screen text in English, Korean and Vietnamese. Each edition lists the languages it offers (edition.js). */
(function (root) {
  "use strict";
  const STRINGS = {
    en: {
      langName: "English",
      docTitle: "Photo Coloring Pages · Moon & Calm",
      appTitle: "Photo Coloring Pages",
      by: "by Moon & Calm",
      language: "Language",
      choose: "Choose a photo",
      drop: "or drop it here",
      privacy: "<b>Your photo stays on this device.</b> Nothing is uploaded — the coloring page is drawn right here, even offline.",
      tip1: "Photos with one clear subject work best: a pet, a person, a house, a flower.",
      tip2: "Good light and a plain background give cleaner lines.",
      canvas: "Your coloring page",
      busy: "Drawing your page…",
      peek: "Hold to see photo",
      style: "Style",
      method: "Lines", clean: "Clean outlines", sketch: "Sketch",
      simple: "Simple", simpleSub: "Big shapes · kids",
      classic: "Classic", classicSub: "Balanced",
      detailed: "Detailed", detailedSub: "Fine lines · adults",
      fineTune: "Fine-tune",
      detail: "Detail",
      thickness: "Line weight",
      cleanup: "Clean up specks",
      titleLabel: "Title on the page",
      optional: "(optional)",
      titlePh: "e.g. Grandma's Garden",
      paper: "Paper",
      paperSize: "Paper size",
      letter: "US Letter",
      a4: "A4",
      print: "Print",
      save: "Save image",
      share: "Share",
      again: "← Use another photo",
      books: "Love coloring? Moon & Calm makes calm, large-print coloring and puzzle books — each one has a free sample.",
      booksLink: "See the books →",
      foot: "Made by Moon & Calm · Free to use for personal and classroom pages.",
      notPhoto: "That file is not a photo. Please choose a JPG or PNG.",
      cantOpen: "This photo can't be opened here. Please try a JPG or PNG. (On iPhone: Settings › Camera › Formats › Most Compatible.)",
      saved: "Saved to your downloads.",
      savedApp: "Saved to your gallery, in the Moon and Calm album (Pictures folder).",
      chooser: "Choose where to save your page.",
      saveError: "Sorry, the page could not be saved.",
      imageError: "Sorry, the image could not be made.",
      noShare: "Sharing is not available here. Use Save image instead.",
      pageName: "Coloring page",
    },
    ko: {
      langName: "한국어",
      docTitle: "사진 색칠 도안 · Moon & Calm",
      appTitle: "사진 색칠 도안",
      by: "Moon & Calm",
      language: "언어",
      choose: "사진 선택",
      drop: "또는 여기에 끌어다 놓기",
      privacy: "<b>사진은 이 기기 밖으로 나가지 않습니다.</b> 사진을 어디에도 올리지 않으며, 인터넷이 없어도 이 화면에서 바로 도안을 만듭니다.",
      tip1: "반려동물, 사람, 집, 꽃처럼 대상이 하나로 뚜렷한 사진이 가장 잘 나옵니다.",
      tip2: "밝고 배경이 단순한 사진일수록 선이 깔끔합니다.",
      canvas: "색칠 도안",
      busy: "도안을 그리는 중…",
      peek: "길게 눌러 원본 보기",
      style: "스타일",
      method: "선", clean: "깔끔한 윤곽선", sketch: "스케치",
      simple: "단순", simpleSub: "큰 모양 · 어린이",
      classic: "기본", classicSub: "균형 잡힌",
      detailed: "섬세", detailedSub: "가는 선 · 성인",
      fineTune: "세부 조정",
      detail: "세밀도",
      thickness: "선 굵기",
      cleanup: "잡티 제거",
      titleLabel: "도안 제목",
      optional: "(선택)",
      titlePh: "예: 할머니의 정원",
      paper: "용지",
      paperSize: "용지 크기",
      letter: "US 레터",
      a4: "A4",
      print: "인쇄",
      save: "이미지 저장",
      share: "공유",
      again: "← 다른 사진 고르기",
      books: "",
      booksLink: "",
      foot: "Moon & Calm 제작 · 개인·수업용으로 무료로 사용할 수 있습니다.",
      notPhoto: "사진 파일이 아닙니다. JPG나 PNG 사진을 골라 주세요.",
      cantOpen: "이 사진은 여기서 열 수 없습니다. JPG나 PNG 사진으로 다시 시도해 주세요. (iPhone: 설정 › 카메라 › 포맷 › 높은 호환성)",
      saved: "다운로드 폴더에 저장했습니다.",
      savedApp: "갤러리의 'Moon and Calm' 앨범(Pictures 폴더)에 저장했습니다.",
      chooser: "저장할 곳을 골라 주세요.",
      saveError: "죄송합니다. 도안을 저장하지 못했습니다.",
      imageError: "죄송합니다. 이미지를 만들지 못했습니다.",
      noShare: "여기서는 공유할 수 없습니다. '이미지 저장'을 이용해 주세요.",
      pageName: "색칠 도안",
    },
    vi: {
      langName: "Tiếng Việt",
      docTitle: "Tranh tô màu từ ảnh · Moon & Calm",
      appTitle: "Tranh tô màu từ ảnh",
      by: "của Moon & Calm",
      language: "Ngôn ngữ",
      choose: "Chọn ảnh",
      drop: "hoặc kéo thả ảnh vào đây",
      privacy: "<b>Ảnh của bạn không rời khỏi thiết bị này.</b> Ảnh không được tải lên đâu cả — trang tô màu được tạo ngay trên máy, kể cả khi không có mạng.",
      tip1: "Ảnh có một chủ thể rõ ràng cho kết quả đẹp nhất: thú cưng, một người, ngôi nhà, bông hoa.",
      tip2: "Ảnh đủ sáng và nền đơn giản sẽ cho nét rõ và sạch hơn.",
      canvas: "Trang tô màu của bạn",
      busy: "Đang tạo trang tô màu…",
      peek: "Nhấn giữ để xem ảnh gốc",
      style: "Kiểu nét",
      method: "Nét vẽ", clean: "Viền gọn gàng", sketch: "Phác thảo",
      simple: "Đơn giản", simpleSub: "Hình lớn · trẻ em",
      classic: "Cơ bản", classicSub: "Cân bằng",
      detailed: "Chi tiết", detailedSub: "Nét mảnh · người lớn",
      fineTune: "Tinh chỉnh",
      detail: "Độ chi tiết",
      thickness: "Độ dày nét",
      cleanup: "Xóa chấm nhỏ",
      titleLabel: "Tiêu đề trên trang",
      optional: "(không bắt buộc)",
      titlePh: "Ví dụ: Khu vườn của bà",
      paper: "Khổ giấy",
      paperSize: "Khổ giấy",
      letter: "US Letter",
      a4: "A4",
      print: "In",
      save: "Lưu ảnh",
      share: "Chia sẻ",
      again: "← Chọn ảnh khác",
      books: "",
      booksLink: "",
      foot: "Sản phẩm của Moon & Calm · Miễn phí cho mục đích cá nhân và lớp học.",
      notPhoto: "Tệp này không phải là ảnh. Vui lòng chọn ảnh JPG hoặc PNG.",
      cantOpen: "Không mở được ảnh này. Vui lòng thử ảnh JPG hoặc PNG. (Trên iPhone: Cài đặt › Camera › Định dạng › Tương thích nhất.)",
      saved: "Đã lưu vào thư mục Tải xuống.",
      savedApp: "Đã lưu vào album Moon and Calm (thư mục Pictures).",
      chooser: "Hãy chọn nơi lưu trang tô màu.",
      saveError: "Rất tiếc, không lưu được trang tô màu.",
      imageError: "Rất tiếc, không tạo được ảnh.",
      noShare: "Không thể chia sẻ ở đây. Hãy dùng nút Lưu ảnh.",
      pageName: "Trang tô màu",
    },
  };

  let lang = "en";
  const t = (key) => (STRINGS[lang] && STRINGS[lang][key]) ?? STRINGS.en[key] ?? key;

  /** Fills every element marked data-i18n (text), data-i18n-html, data-i18n-ph (placeholder), data-i18n-aria. */
  function apply(doc) {
    doc.documentElement.lang = lang;
    doc.title = t("docTitle");
    doc.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    doc.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    doc.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    doc.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  }

  /** The language to start in: the saved choice, else the device language, else the edition's first. */
  function pick(langs, saved, navLangs) {
    if (saved && langs.includes(saved)) return saved;
    for (const l of navLangs || []) {
      const base = String(l).toLowerCase().split("-")[0];
      if (langs.includes(base)) return base;
    }
    return langs[0];
  }

  root.I18N = {
    STRINGS, t, apply, pick,
    get lang() { return lang; },
    set lang(v) { if (STRINGS[v]) lang = v; },
  };
})(globalThis);
