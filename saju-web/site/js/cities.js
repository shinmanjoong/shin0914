// 태어난 곳. [영어 이름, 한국어 이름, IANA 시간대, 경도(동경이 +)]. 목록에 없으면 같은 시간대의 가까운 도시를 고르게 한다.
export const CITIES = [
  ["Asia", "아시아", [
    ["South Korea", "한국", "Asia/Seoul", 127], ["Pyongyang", "평양", "Asia/Pyongyang", 125.8], ["Tokyo", "도쿄", "Asia/Tokyo", 139.7], ["Osaka", "오사카", "Asia/Tokyo", 135.5],
    ["Beijing", "베이징", "Asia/Shanghai", 116.4], ["Shanghai", "상하이", "Asia/Shanghai", 121.5], ["Chengdu", "청두", "Asia/Shanghai", 104.1], ["Hong Kong", "홍콩", "Asia/Hong_Kong", 114.2], ["Taipei", "타이베이", "Asia/Taipei", 121.5],
    ["Manila", "마닐라", "Asia/Manila", 121], ["Ho Chi Minh City", "호찌민", "Asia/Ho_Chi_Minh", 106.7], ["Hanoi", "하노이", "Asia/Bangkok", 105.8], ["Bangkok", "방콕", "Asia/Bangkok", 100.5],
    ["Singapore", "싱가포르", "Asia/Singapore", 103.8], ["Kuala Lumpur", "쿠알라룸푸르", "Asia/Kuala_Lumpur", 101.7], ["Jakarta", "자카르타", "Asia/Jakarta", 106.8], ["Bali", "발리", "Asia/Makassar", 115.2],
    ["Ulaanbaatar", "울란바토르", "Asia/Ulaanbaatar", 106.9], ["Dhaka", "다카", "Asia/Dhaka", 90.4], ["Kolkata", "콜카타", "Asia/Kolkata", 88.4], ["Delhi", "델리", "Asia/Kolkata", 77.2], ["Mumbai", "뭄바이", "Asia/Kolkata", 72.9], ["Bengaluru", "벵갈루루", "Asia/Kolkata", 77.6],
    ["Kathmandu", "카트만두", "Asia/Kathmandu", 85.3], ["Colombo", "콜롬보", "Asia/Colombo", 79.9], ["Karachi", "카라치", "Asia/Karachi", 67], ["Tashkent", "타슈켄트", "Asia/Tashkent", 69.2], ["Almaty", "알마티", "Asia/Almaty", 76.9],
  ]],
  ["North America", "북아메리카", [
    ["New York", "뉴욕", "America/New_York", -74], ["Boston", "보스턴", "America/New_York", -71.1], ["Washington, DC", "워싱턴 DC", "America/New_York", -77], ["Atlanta", "애틀랜타", "America/New_York", -84.4], ["Miami", "마이애미", "America/New_York", -80.2], ["Detroit", "디트로이트", "America/Detroit", -83],
    ["Chicago", "시카고", "America/Chicago", -87.6], ["Dallas", "댈러스", "America/Chicago", -96.8], ["Houston", "휴스턴", "America/Chicago", -95.4], ["Minneapolis", "미니애폴리스", "America/Chicago", -93.3], ["New Orleans", "뉴올리언스", "America/Chicago", -90.1],
    ["Denver", "덴버", "America/Denver", -105], ["Salt Lake City", "솔트레이크시티", "America/Denver", -111.9], ["Phoenix", "피닉스", "America/Phoenix", -112.1], ["Las Vegas", "라스베이거스", "America/Los_Angeles", -115.1],
    ["Los Angeles", "로스앤젤레스", "America/Los_Angeles", -118.2], ["San Francisco", "샌프란시스코", "America/Los_Angeles", -122.4], ["Seattle", "시애틀", "America/Los_Angeles", -122.3], ["Anchorage", "앵커리지", "America/Anchorage", -149.9], ["Honolulu", "호놀룰루", "Pacific/Honolulu", -157.9],
    ["Toronto", "토론토", "America/Toronto", -79.4], ["Montreal", "몬트리올", "America/Toronto", -73.6], ["Halifax", "핼리팩스", "America/Halifax", -63.6], ["Winnipeg", "위니펙", "America/Winnipeg", -97.1], ["Calgary", "캘거리", "America/Edmonton", -114.1], ["Vancouver", "밴쿠버", "America/Vancouver", -123.1],
    ["Mexico City", "멕시코시티", "America/Mexico_City", -99.1], ["San Juan", "산후안", "America/Puerto_Rico", -66.1], ["Kingston", "킹스턴", "America/Jamaica", -76.8], ["Havana", "아바나", "America/Havana", -82.4], ["Santo Domingo", "산토도밍고", "America/Santo_Domingo", -69.9], ["Guatemala City", "과테말라시티", "America/Guatemala", -90.5], ["Panama City", "파나마시티", "America/Panama", -79.5],
  ]],
  ["South America", "남아메리카", [
    ["São Paulo", "상파울루", "America/Sao_Paulo", -46.6], ["Rio de Janeiro", "리우데자네이루", "America/Sao_Paulo", -43.2], ["Buenos Aires", "부에노스아이레스", "America/Argentina/Buenos_Aires", -58.4], ["Santiago", "산티아고", "America/Santiago", -70.7], ["Lima", "리마", "America/Lima", -77], ["Bogotá", "보고타", "America/Bogota", -74.1], ["Caracas", "카라카스", "America/Caracas", -66.9], ["Quito", "키토", "America/Guayaquil", -78.5], ["La Paz", "라파스", "America/La_Paz", -68.1],
  ]],
  ["Europe", "유럽", [
    ["London", "런던", "Europe/London", -0.1], ["Manchester", "맨체스터", "Europe/London", -2.2], ["Edinburgh", "에든버러", "Europe/London", -3.2], ["Dublin", "더블린", "Europe/Dublin", -6.3], ["Lisbon", "리스본", "Europe/Lisbon", -9.1], ["Madrid", "마드리드", "Europe/Madrid", -3.7], ["Barcelona", "바르셀로나", "Europe/Madrid", 2.2], ["Paris", "파리", "Europe/Paris", 2.4], ["Brussels", "브뤼셀", "Europe/Brussels", 4.4], ["Amsterdam", "암스테르담", "Europe/Amsterdam", 4.9],
    ["Berlin", "베를린", "Europe/Berlin", 13.4], ["Frankfurt", "프랑크푸르트", "Europe/Berlin", 8.7], ["Munich", "뮌헨", "Europe/Berlin", 11.6], ["Zurich", "취리히", "Europe/Zurich", 8.5], ["Vienna", "빈", "Europe/Vienna", 16.4], ["Rome", "로마", "Europe/Rome", 12.5], ["Milan", "밀라노", "Europe/Rome", 9.2], ["Prague", "프라하", "Europe/Prague", 14.4], ["Warsaw", "바르샤바", "Europe/Warsaw", 21], ["Budapest", "부다페스트", "Europe/Budapest", 19],
    ["Copenhagen", "코펜하겐", "Europe/Copenhagen", 12.6], ["Oslo", "오슬로", "Europe/Oslo", 10.8], ["Stockholm", "스톡홀름", "Europe/Stockholm", 18.1], ["Helsinki", "헬싱키", "Europe/Helsinki", 24.9], ["Athens", "아테네", "Europe/Athens", 23.7], ["Bucharest", "부쿠레슈티", "Europe/Bucharest", 26.1], ["Kyiv", "키이우", "Europe/Kiev", 30.5], ["Istanbul", "이스탄불", "Europe/Istanbul", 29], ["Moscow", "모스크바", "Europe/Moscow", 37.6],
  ]],
  ["Middle East and Africa", "중동과 아프리카", [
    ["Dubai", "두바이", "Asia/Dubai", 55.3], ["Riyadh", "리야드", "Asia/Riyadh", 46.7], ["Tehran", "테헤란", "Asia/Tehran", 51.4], ["Jerusalem", "예루살렘", "Asia/Jerusalem", 35.2], ["Beirut", "베이루트", "Asia/Beirut", 35.5], ["Cairo", "카이로", "Africa/Cairo", 31.2], ["Casablanca", "카사블랑카", "Africa/Casablanca", -7.6], ["Accra", "아크라", "Africa/Accra", -0.2], ["Lagos", "라고스", "Africa/Lagos", 3.4], ["Nairobi", "나이로비", "Africa/Nairobi", 36.8], ["Addis Ababa", "아디스아바바", "Africa/Addis_Ababa", 38.7], ["Johannesburg", "요하네스버그", "Africa/Johannesburg", 28],
  ]],
  ["Oceania", "오세아니아", [
    ["Sydney", "시드니", "Australia/Sydney", 151.2], ["Melbourne", "멜버른", "Australia/Melbourne", 145], ["Brisbane", "브리즈번", "Australia/Brisbane", 153], ["Adelaide", "애들레이드", "Australia/Adelaide", 138.6], ["Perth", "퍼스", "Australia/Perth", 115.9], ["Auckland", "오클랜드", "Pacific/Auckland", 174.8], ["Suva", "수바", "Pacific/Fiji", 178.4], ["Guam", "괌", "Pacific/Guam", 144.8],
  ]],
];
