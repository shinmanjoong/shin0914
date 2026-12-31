// series.js로 게시글 10개를 만든다. 사용: node make_captions.js > captions.md
const S=require('./series.js');
console.log('# 게시글 10개\n\n`series.js`에서 자동으로 만든 파일입니다. 직접 고치지 말고 `make_captions.js`를 고친 뒤 다시 만듭니다.\n');
S.forEach((e,i)=>console.log(`## ${i+1}편: ${e.rom} ${e.hanja}\n\n\`\`\`text\n${e.rom}${e.rom=='Sin'?' (say “sheen”)':''}, ${e.name[0].toLowerCase()+e.name.slice(1)}: Day Master ${i+1} of 10 in Korean saju.\n\nYour Day Master comes from the day you were born, not from a quiz.\n\nWho does this remind you of?\n\nFree starter guide: link in bio. For fun and self-reflection.\n\n#saju #koreanastrology #fourpillars #daymaster #bazi\n\`\`\`\n`));
