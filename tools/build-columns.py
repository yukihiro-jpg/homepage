#!/usr/bin/env python3
"""
コラムの台帳（columns.json）から、コラムへのリンクをまとめて作り直すスクリプト。

■ 実行方法
      python3 tools/build-columns.py

■ 作り直す場所（HTMLコメントの目印の間だけを書き換える。目印の外は触らない）
  1. column.html      … <!-- columns:list -->〜<!-- /columns:list -->      全件の一覧
  2. index.html       … <!-- columns:latest -->〜<!-- /columns:latest -->  新着5件
  3. sitemap.xml      … <!-- columns:sitemap -->〜<!-- /columns:sitemap --> コラムのURL
  4. 全HTMLのうち、次の目印があるところ … 分野別の関連コラム
        <!-- columns:related tag=stock -->〜<!-- /columns:related -->
     tag= には columns.json の tag_names のキーを書く。カンマ区切りで複数可
     （例：tag=land,stock）。そのページ自身は一覧から除く。

■ 新しいコラムを公開するとき
  columns.json の "columns" の先頭に1件追加して、このスクリプトを実行する。
  まだ一覧に出したくない記事は "hidden": true を付けておく（一覧・サイトマップに出ない）。
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://kskac.com/"
LATEST_COUNT = 5


def load():
    data = json.loads((ROOT / "columns.json").read_text(encoding="utf-8"))
    cols = [c for c in data["columns"] if not c.get("hidden")]
    tag_names = data["tag_names"]
    for c in data["columns"]:
        if not (ROOT / c["file"]).exists():
            sys.exit(f"エラー：{c['file']} がありません")
        for t in c.get("tags", []):
            if t not in tag_names:
                sys.exit(f"エラー：{c['file']} のタグ「{t}」が tag_names にありません")
    cols.sort(key=lambda c: c["date"], reverse=True)
    return cols, tag_names


def dot(date):
    return date.replace("-", ".")


def list_item(c, indent, with_cat_attr):
    sp = " " * indent
    cat_attr = f' data-cat="{c["cat"]}"' if with_cat_attr else ""
    return (f'{sp}<a class="news-item"{cat_attr} href="{c["file"]}">\n'
            f'{sp}  <time class="news-date" datetime="{c["date"]}">{dot(c["date"])}</time>\n'
            f'{sp}  <span class="news-cat">{c["cat"]}</span>\n'
            f'{sp}  <span class="news-text">{c["title"]}</span>\n'
            f'{sp}</a>\n')


def related_item(c, indent):
    sp = " " * indent
    return (f'{sp}<li>\n'
            f'{sp}  <a href="{c["file"]}">\n'
            f'{sp}    <span class="related-meta"><time datetime="{c["date"]}">{dot(c["date"])}</time>'
            f'<span class="news-cat">{c["cat"]}</span></span>\n'
            f'{sp}    <span class="related-title">{c["title"]}</span>\n'
            f'{sp}  </a>\n'
            f'{sp}</li>\n')


def replace_block(text, start_pat, end_mark, make, path):
    """start_pat（正規表現）〜end_mark の間を make(match, indent) の結果で置き換える"""
    out, pos, n = [], 0, 0
    for m in re.finditer(start_pat, text):
        if m.start() < pos:
            continue
        end = text.find(end_mark, m.end())
        if end == -1:
            sys.exit(f"エラー：{path} の {end_mark} が見つかりません")
        line_start = text.rfind("\n", 0, end) + 1
        indent = len(text[line_start:end]) - len(text[line_start:end].lstrip(" "))
        out.append(text[pos:m.end()] + "\n" + make(m, indent) + " " * indent)
        pos = end
        n += 1
    out.append(text[pos:])
    return "".join(out), n


def main():
    cols, tag_names = load()
    changed = []

    def write(path, new):
        p = ROOT / path
        if p.read_text(encoding="utf-8") != new:
            p.write_text(new, encoding="utf-8")
            changed.append(path)

    # 1. column.html（全件）
    t = (ROOT / "column.html").read_text(encoding="utf-8")
    t, n = replace_block(t, r"<!-- columns:list -->", "<!-- /columns:list -->",
                         lambda m, ind: "".join(list_item(c, ind, True) for c in cols), "column.html")
    if n != 1:
        sys.exit("エラー：column.html に <!-- columns:list --> がありません")
    write("column.html", t)

    # 2. index.html（新着5件）
    t = (ROOT / "index.html").read_text(encoding="utf-8")
    t, n = replace_block(t, r"<!-- columns:latest -->", "<!-- /columns:latest -->",
                         lambda m, ind: "".join(list_item(c, ind, False) for c in cols[:LATEST_COUNT]), "index.html")
    if n != 1:
        sys.exit("エラー：index.html に <!-- columns:latest --> がありません")
    write("index.html", t)

    # 3. sitemap.xml（コラムのURL）
    t = (ROOT / "sitemap.xml").read_text(encoding="utf-8")

    def sm(m, ind):
        sp = " " * ind
        return "".join(f"{sp}<url>\n{sp}  <loc>{SITE}{c['file']}</loc>\n"
                       f"{sp}  <lastmod>{c.get('updated', c['date'])}</lastmod>\n"
                       f"{sp}  <priority>0.6</priority>\n{sp}</url>\n" for c in cols)
    t, n = replace_block(t, r"<!-- columns:sitemap -->", "<!-- /columns:sitemap -->", sm, "sitemap.xml")
    if n != 1:
        sys.exit("エラー：sitemap.xml に <!-- columns:sitemap --> がありません")
    write("sitemap.xml", t)

    # 4. 分野別の関連コラム（目印のある全ページ）
    for p in sorted(ROOT.glob("*.html")):
        t = p.read_text(encoding="utf-8")
        if "<!-- columns:related" not in t:
            continue

        def rel(m, ind, page=p.name):
            tags = [x.strip() for x in m.group(1).split(",")]
            for x in tags:
                if x not in tag_names:
                    sys.exit(f"エラー：{page} の tag={x} が tag_names にありません")
            hit = [c for c in cols if c["file"] != page and set(tags) & set(c.get("tags", []))]
            return "".join(related_item(c, ind) for c in hit)
        t, _ = replace_block(t, r"<!-- columns:related tag=([a-z,]+) -->", "<!-- /columns:related -->", rel, p.name)
        write(p.name, t)

    print("更新したファイル：" + ("、".join(changed) if changed else "なし（変更なし）"))


if __name__ == "__main__":
    main()
