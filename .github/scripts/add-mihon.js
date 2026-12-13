// 開いている「見本: …」の issue を全部見て、見本を extra.json に足す。
// 自動で足すのは、このリポジトリの持ち主が作った issue だけ。ほかの人の issue は「ok」のラベルが付いたものだけ。
// まとめて処理するので、続けて何件届いても取りこぼさない。結果は results.json に書く(あとの手順で issue に書き込んで閉じる)。
const fs = require('fs');

const owner = process.env.OWNER || '';
const issues = JSON.parse(fs.readFileSync('issues.json', 'utf8'));
const file = 'extra.json';
let data;
try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { data = { v: 1, items: [] }; }
if (!Array.isArray(data.items)) data.items = [];

function handle(body) {
  const m = (body || '').match(/```mihon\s*([\s\S]*?)```/);
  if (!m) return '見本のデータが見つかりませんでした。登録していません。';
  let j;
  try { j = JSON.parse(m[1]); } catch (e) { return '見本のデータが壊れていました。登録していません。'; }
  if (!j || typeof j !== 'object') return '見本のデータが壊れていました。登録していません。';
  // 名前: 30文字まで。制御文字と < > は使えない。空でもよい(その場合は名前の形をそのまま表示する)。
  const name = typeof j.name === 'string' ? j.name.trim() : '';
  if (name.length > 30 || /[\u0000-\u001f\u007f<>]/.test(name)) return '名前が長すぎるか、使えない文字が入っています。登録していません。';
  // 見本: 120x18 = 2160 個の数を、1個4ビットで詰めて base64url にしたもの(1440文字)。
  if (typeof j.d !== 'string' || !/^[A-Za-z0-9_-]{1440}$/.test(j.d)) return '見本の大きさが合いません。登録していません。';
  if (data.items.length >= 300) return '登録できる数の上限(300)に達しています。登録していません。';
  if (data.items.some(x => x.d === j.d)) return '同じ見本が、もう登録されています。';
  data.items.push({ name, d: j.d });
  return '公開版に登録しました' + (name ? '（' + name + '）' : '（名前なし。名前の形をそのまま表示します）') + '。1〜2分で、ドロップ読み取りのページに反映されます。';
}

const results = [];
for (const it of issues) {
  if (!String(it.title || '').startsWith('見本:')) continue;
  const mine = it.author && it.author.login === owner;
  const okd = (it.labels || []).some(l => l.name === 'ok');
  if (!mine && !okd) continue;          // 持ち主が認めるまで、そのまま置いておく
  results.push({ number: it.number, msg: handle(it.body) });
}
fs.writeFileSync(file, JSON.stringify(data) + '\n');
fs.writeFileSync('results.json', JSON.stringify(results));
console.log(results.length + ' 件を処理しました');
