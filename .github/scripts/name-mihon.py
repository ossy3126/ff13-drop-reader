# いま足した見本に名前がないとき、見本の形から文字を読んで、素材の名前の一覧(materials.txt)と照らす。
# はっきり1つに決まるときだけ、名前を付ける。少しでも怪しければ、名前なしのままにする(間違った名前を付けないため)。
import base64, json, os, subprocess, sys
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__))
MAT = [x.strip() for x in open(os.path.join(HERE, 'materials.txt'), encoding='utf-8') if x.strip()]

def lev(a, b):
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        p = d[0]; d[0] = i
        for j, cb in enumerate(b, 1):
            c = d[j]; d[j] = min(d[j] + 1, d[j - 1] + 1, p + (ca != cb)); p = c
    return d[-1]

def decode(b):
    raw = base64.urlsafe_b64decode(b + '=' * (-len(b) % 4))
    out = []
    for c in raw:
        out += [((c >> 4) - 8) * 16, ((c & 15) - 8) * 16]
    return np.array(out, np.float32).reshape(18, 120)

def image(a):
    g = np.clip(40 + a * 1.7, 0, 255).astype(np.uint8)
    g = cv2.resize(g, None, fx=5, fy=5, interpolation=cv2.INTER_CUBIC)
    h, w = g.shape
    M = np.float32([[1, 0.22, -0.22 * h / 2], [0, 1, 0]])          # 斜めの字を、まっすぐに起こす
    g = cv2.warpAffine(g, M, (w, h), borderMode=cv2.BORDER_REPLICATE)
    g = cv2.GaussianBlur(g, (0, 0), 1.5)
    _, g = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return cv2.copyMakeBorder(255 - g, 25, 25, 25, 25, cv2.BORDER_CONSTANT, value=255)

def guess(d64):
    cv2.imwrite('/tmp/mihon.png', image(decode(d64)))
    text = subprocess.run(['tesseract', '/tmp/mihon.png', '-', '-l', 'jpn', '--psm', '7'],
                          capture_output=True, text=True).stdout.strip().replace(' ', '')
    best = min(MAT, key=lambda m: lev(text, m))
    return best if lev(text, best) <= max(1, len(best) // 3) else ''

def main():
    data = json.load(open('extra.json', encoding='utf-8'))
    changed = False
    for it in data.get('items', []):
        if it.get('name') or it.get('o'):
            continue
        it['o'] = 1                      # 1回試した印(何度も読み直さない)
        changed = True
        name = guess(it['d'])
        if name:
            it['name'] = name
            print('素材の名前を付けました:', name)
    if changed:
        json.dump(data, open('extra.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        open('extra.json', 'a', encoding='utf-8').write('\n')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        print(guess(sys.argv[1]))      # 試験用
    else:
        main()
