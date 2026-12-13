// 「見本: …」という題の issue の本文から見本を取り出して、extra.json に足す。
// 結果の文は result.txt に書く(あとの手順で issue に書き込んで閉じる)。
const fs = require('fs');

function done(msg) {
  fs.writeFileSync('result.txt', msg + '\n');
  process.exit(0);
}

const body = process.env.ISSUE_BODY || '';
const m = body.match(/```mihon\s*([\s\S]*?)```/);
if (!m) done('見本のデータが見つかりませんでした。登録していません。');

let j;
try { j = JSON.parse(m[1]); } catch (e) { done('見本のデータが壊れていました。登録していません。'); }
if (!j || typeof j !== 'object') done('見本のデータが壊れていました。登録していません。');

// 名前: 30文字まで。制御文字と < > は使えない。空でもよい(その場合は画像で表示する)。
const name = typeof j.name === 'string' ? j.name.trim() : '';
if (name.length > 30 || /[\u0000-\u001f\u007f<>]/.test(name)) done('名前が長すぎるか、使えない文字が入っています。登録していません。');

// 見本: 120x18 = 2160 個の数を、1個4ビットで詰めて base64url にしたもの(1440文字)。
if (typeof j.d !== 'string' || !/^[A-Za-z0-9_-]{1440}$/.test(j.d)) done('見本の大きさが合いません。登録していません。');

const file = 'extra.json';
let data;
try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { data = { v: 1, items: [] }; }
if (!Array.isArray(data.items)) data.items = [];
if (data.items.length >= 300) done('登録できる数の上限(300)に達しています。登録していません。');
if (data.items.some(x => x.d === j.d)) done('同じ見本が、もう登録されています。');

data.items.push({ name, d: j.d });
fs.writeFileSync(file, JSON.stringify(data) + '\n');
done('公開版に登録しました' + (name ? '（' + name + '）' : '（名前なし。名前の形をそのまま表示します）') + '。1〜2分で、ドロップ読み取りのページに反映されます。');
