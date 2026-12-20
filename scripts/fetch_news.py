#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
桃園市立楊梅高中（https://www.ymhs.tyc.edu.tw/）最近 30 天最新消息爬蟲腳本
功能：
1. 自動探測首頁 iSchool 最新消息模組（消息公佈欄、榮譽榜）之 UID（並內建備援 UID）。
2. 透過官方 JSON 介面分頁擷取公告清單，正確處理置頂公告（top=1）與一般公告（top=0）排序邏輯。
3. 篩選台灣時間（UTC+8）最近 30 天內發佈的所有最新消息。
4. 多執行緒擷取單篇公告內文摘要、完整 HTML 內容、精確發佈時間與附件下載網址。
5. 彙整統計分析指標（每日趨勢、發佈單位統計、類別統計、熱門排行）並輸出至 data/news.json。
"""

from __future__ import annotations

import concurrent.futures
import datetime
import html as html_lib
import json
import os
import re
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from typing import Any, Dict, List, Optional, Tuple

BASE_URL = "https://www.ymhs.tyc.edu.tw"
HOME_URL = f"{BASE_URL}/home"
QUERY_API_URL = f"{BASE_URL}/ischool/widget/site_news/news_query_json.php"
SHOW_DETAIL_URL = f"{BASE_URL}/ischool/public/news_view/show.php"
ATTACH_BASE_URL = f"{BASE_URL}/ischool/news/attached"

# 預設已知的 Widget UID 備援清單（當首頁結構微調時仍可穩定運作）
DEFAULT_BOARDS = [
    {
        "uid": "WID_221_2_cb433ea5c913a429e1cb34bda18d5c1a783fd5b6",
        "board_name": "消息公佈欄",
    },
    {
        "uid": "WID_221_2_49784cb6e6ebb319808a2b373903ebf671f235c4",
        "board_name": "榮譽榜",
    },
]

DAYS_WINDOW = 30
MAX_ROWS_PER_PAGE = 50
MAX_PAGES_SAFETY = 25
REQUEST_TIMEOUT = 20
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

TW_TZ = datetime.timezone(datetime.timedelta(hours=8), name="Asia/Taipei")


def create_ssl_context() -> ssl.SSLContext:
    """建立相容校園網站憑證鏈的 SSL Context。"""
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


SSL_CTX = create_ssl_context()


def http_get(url: str, timeout: int = REQUEST_TIMEOUT) -> str:
    """發送 HTTP GET 請求並回傳 UTF-8 字串。"""
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
            "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def http_post_form(url: str, form_data: Dict[str, str], timeout: int = REQUEST_TIMEOUT) -> str:
    """發送 HTTP POST 表單請求並回傳 UTF-8 字串。"""
    encoded = urllib.parse.urlencode(form_data).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=encoded,
        headers={
            "User-Agent": USER_AGENT,
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": HOME_URL,
        },
    )
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def discover_boards() -> List[Dict[str, str]]:
    """從楊梅高中首頁動態探測 site_news 區塊的 UID 與標題名稱。"""
    try:
        page_html = http_get(HOME_URL)
        body_pos = page_html.find("<body")
        body_html = page_html[body_pos:] if body_pos != -1 else page_html

        discovered: List[Dict[str, str]] = []
        seen_uids = set()

        pattern = re.compile(
            r"site_news\s+(WID_\d+_2_[a-f0-9]+)\s+widget-x['\"]>.*?"
            r"widget-title-text1[^>]*>\s*<span>([^<]+)</span>",
            re.DOTALL | re.IGNORECASE,
        )
        for match in pattern.finditer(body_html):
            uid = match.group(1).strip()
            title = html_lib.unescape(match.group(2).strip())
            if uid not in seen_uids:
                seen_uids.add(uid)
                discovered.append({"uid": uid, "board_name": title or "最新消息"})

        if discovered:
            print(f"[探測成功] 從首頁自動識別 {len(discovered)} 個公告區塊：{[b['board_name'] for b in discovered]}")
            return discovered
    except Exception as exc:
        print(f"[警告] 首頁動態探測失敗，改用預設區塊設定：{exc}", file=sys.stderr)

    return DEFAULT_BOARDS


def parse_date_str(date_text: str) -> Optional[datetime.date]:
    """解析 YYYY/MM/DD 或 YYYY-MM-DD 日期字串。"""
    if not date_text:
        return None
    cleaned = date_text.strip().split()[0].replace("/", "-")
    match = re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})$", cleaned)
    if not match:
        return None
    try:
        return datetime.date(int(match.group(1)), int(match.group(2)), int(match.group(3)))
    except ValueError:
        return None


def js_unescape(text: str) -> str:
    """還原 iSchool JavaScript unescape 格式字串（支援 %uXXXX 與 %XX）。"""
    def replace_unicode(m: re.Match) -> str:
        return chr(int(m.group(1), 16))

    step1 = re.sub(r"%u([0-9a-fA-F]{4})", replace_unicode, text)
    return urllib.parse.unquote(step1)


class HTMLTextExtractor(HTMLParser):
    """將 HTML 轉換為乾淨易讀的純文字段落。"""

    BLOCK_TAGS = {"p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6"}

    def __init__(self) -> None:
        super().__init__()
        self.parts: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag.lower() in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        self.parts.append(data)

    def get_clean_text(self) -> str:
        raw = html_lib.unescape("".join(self.parts))
        lines = [re.sub(r"[ \t\u3000]+", " ", ln).strip() for ln in raw.splitlines()]
        non_empty = [ln for ln in lines if ln]
        return "\n".join(non_empty)


def sanitize_content_html(raw_html: str) -> str:
    """移除潛在危險標籤與多餘內聯事件，保留乾淨排版供前端安全渲染。"""
    cleaned = re.sub(r"<(script|style|iframe|object|embed)[^>]*>.*?</\1>", "", raw_html, flags=re.DOTALL | re.I)
    cleaned = re.sub(r"\son\w+\s*=\s*(['\"]).*?\1", "", cleaned, flags=re.DOTALL | re.I)
    cleaned = re.sub(r"javascript\s*:", "", cleaned, flags=re.I)
    return cleaned.strip()


def fetch_single_detail(news_id: str) -> Dict[str, Any]:
    """擷取單篇內文型公告（show.php）的詳細內文、精確發佈時間與附件列表。"""
    detail_url = f"{SHOW_DETAIL_URL}?nid={urllib.parse.quote(str(news_id))}"
    result: Dict[str, Any] = {
        "detail_url": detail_url,
        "published_at": "",
        "author": "",
        "summary": "",
        "content_text": "",
        "content_html": "",
        "attachments": [],
    }
    try:
        page_html = http_get(detail_url)

        # 精確發佈時間
        time_match = re.search(r'id=["\']info_time["\'][^>]*>([^<]+)<', page_html)
        if time_match:
            result["published_at"] = html_lib.unescape(time_match.group(1)).strip()

        # 發佈人員
        person_match = re.search(r'id=["\']info_person["\'][^>]*>([^<]+)<', page_html)
        if person_match:
            result["author"] = html_lib.unescape(person_match.group(1)).strip()

        # 解析附件清單 g_attached_file_json_data
        attach_match = re.search(r"var\s+g_attached_file_json_data\s*=\s*'([^']*)'", page_html)
        if attach_match and attach_match.group(1).strip():
            try:
                raw_files = json.loads(attach_match.group(1))
                attachments = []
                for entry in raw_files:
                    if isinstance(entry, list) and len(entry) >= 3:
                        file_size = int(entry[1]) if str(entry[1]).isdigit() else 0
                        file_name = js_unescape(str(entry[2])).strip()
                        if file_name:
                            encoded_name = urllib.parse.quote(file_name, safe="").replace("%20", "+")
                            file_url = f"{ATTACH_BASE_URL}/{news_id}/{encoded_name}"
                            attachments.append(
                                {
                                    "name": file_name,
                                    "url": file_url,
                                    "size_bytes": file_size,
                                }
                            )
                result["attachments"] = attachments
            except Exception:
                pass

        # 擷取內文區塊 <div id="content" class="contentArea...">...</div>
        content_pos = page_html.find('id="content"')
        if content_pos != -1:
            start_tag_end = page_html.find(">", content_pos)
            # 往後找外層結束的 </div></div> 結構
            body_end = page_html.rfind("</body>")
            sub = page_html[start_tag_end + 1 : body_end if body_end != -1 else len(page_html)]
            # 移除尾端兩個關閉外層容器的 </div>
            closing_divs = [m.start() for m in re.finditer(r"</div>", sub, flags=re.I)]
            if len(closing_divs) >= 3:
                inner_html = sub[: closing_divs[-3]]
            elif closing_divs:
                inner_html = sub[: closing_divs[-1]]
            else:
                inner_html = sub

            extractor = HTMLTextExtractor()
            extractor.feed(inner_html)
            clean_text = extractor.get_clean_text()
            result["content_text"] = clean_text
            result["content_html"] = sanitize_content_html(inner_html)
            if clean_text:
                flat = re.sub(r"\s+", " ", clean_text).strip()
                result["summary"] = flat[:180] + ("…" if len(flat) > 180 else "")

    except Exception as exc:
        print(f"[警告] 擷取單篇詳細內容失敗 (nid={news_id})：{exc}", file=sys.stderr)

    return result


def fetch_board_recent_news(
    uid: str,
    board_name: str,
    cutoff_date: datetime.date,
    today_date: datetime.date,
) -> List[Dict[str, Any]]:
    """分頁抓取指定區塊最近 30 天內的公告。"""
    collected: List[Dict[str, Any]] = []

    for page_num in range(MAX_PAGES_SAFETY):
        form = {
            "field": "time",
            "order": "DESC",
            "pageNum": str(page_num),
            "maxRows": str(MAX_ROWS_PER_PAGE),
            "keyword": "",
            "uid": uid,
            "tf": "1",
            "auth_type": "user",
        }
        raw_json = http_post_form(QUERY_API_URL, form)
        payload = json.loads(raw_json)
        if not isinstance(payload, list) or len(payload) <= 1:
            break

        meta = payload[0] if isinstance(payload[0], dict) else {}
        total_pages = int(meta.get("totalPages", 1) or 1)
        rows = payload[1:]
        if not rows:
            break

        stop_paging = False
        for row in rows:
            if not isinstance(row, dict):
                continue
            news_id = str(row.get("newsId", "")).strip()
            date_str = str(row.get("time", "")).strip()
            item_date = parse_date_str(date_str)
            is_top = int(row.get("top", 0) or 0) == 1

            if not news_id or not item_date:
                continue

            # 若為最近 30 天內（允許未來 1 天時區緩衝）則納入
            if cutoff_date <= item_date <= (today_date + datetime.timedelta(days=1)):
                row["_parsed_date"] = item_date.isoformat()
                row["_board_name"] = board_name
                row["_uid"] = uid
                collected.append(row)
            else:
                # 重要：置頂公告（top=1）可能包含超過 30 天的舊公告，不能因此中斷翻頁！
                # 只有當非置頂公告（top=0，依日期嚴格遞減）早於 cutoff_date 時，才可安全停止翻頁。
                if not is_top and item_date < cutoff_date:
                    stop_paging = True

        if stop_paging or (page_num + 1) >= total_pages:
            break

    return collected


def build_news_dataset() -> Dict[str, Any]:
    """建置完整的最近 30 天最新消息資料集與統計分析。"""
    now_tw = datetime.datetime.now(TW_TZ)
    today_date = now_tw.date()
    cutoff_date = today_date - datetime.timedelta(days=DAYS_WINDOW)

    print(f"[開始擷取] 台灣時間：{now_tw.strftime('%Y-%m-%d %H:%M:%S')} | 篩選區間：{cutoff_date} ~ {today_date}")

    boards = discover_boards()
    merged_by_id: Dict[str, Dict[str, Any]] = {}

    for board in boards:
        uid = board["uid"]
        bname = board["board_name"]
        items = fetch_board_recent_news(uid, bname, cutoff_date, today_date)
        print(f"  - 區塊「{bname}」擷取到 {len(items)} 則近 {DAYS_WINDOW} 天內公告")
        for item in items:
            nid = str(item["newsId"]).strip()
            if nid not in merged_by_id:
                merged_by_id[nid] = item
            else:
                # 若同時出現在消息公佈欄與榮譽榜，保留置頂標記並合併標籤
                if int(item.get("top", 0) or 0) == 1:
                    merged_by_id[nid]["top"] = 1

    raw_list = list(merged_by_id.values())
    print(f"[去重完成] 共 {len(raw_list)} 則不重複公告，準備擷取單篇內文與附件...")

    # 針對 content_type != 'url' 的公告平行抓取詳細頁
    content_nids = [
        str(it["newsId"]).strip()
        for it in raw_list
        if str(it.get("content_type", "")).strip().lower() != "url"
    ]

    details_map: Dict[str, Dict[str, Any]] = {}
    if content_nids:
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            future_to_nid = {executor.submit(fetch_single_detail, nid): nid for nid in content_nids}
            for future in concurrent.futures.as_completed(future_to_nid):
                nid = future_to_nid[future]
                try:
                    details_map[nid] = future.result()
                except Exception as exc:
                    print(f"[警告] 詳細頁處理異常 (nid={nid})：{exc}", file=sys.stderr)

    normalized_items: List[Dict[str, Any]] = []
    for raw in raw_list:
        nid = str(raw.get("newsId", "")).strip()
        title = html_lib.unescape(str(raw.get("title", "")).strip())
        date_iso = raw["_parsed_date"]
        category = html_lib.unescape(str(raw.get("attr_name", "") or "").strip()) or raw["_board_name"]
        if raw["_board_name"] == "榮譽榜" and category == "最新消息":
            category = "榮譽榜"
        unit = html_lib.unescape(str(raw.get("unit_name", "") or "").strip()) or "校本部"
        publisher = html_lib.unescape(str(raw.get("name", "") or "").strip()) or unit
        clicks = int(str(raw.get("clicks", "0")).strip() or "0")
        is_pinned = int(raw.get("top", 0) or 0) == 1
        content_type = str(raw.get("content_type", "content")).strip().lower()
        raw_content_field = str(raw.get("content", "") or "").strip()

        detail_view_url = f"{SHOW_DETAIL_URL}?nid={urllib.parse.quote(nid)}"

        if content_type == "url" and raw_content_field.startswith(("http://", "https://")):
            link_url = raw_content_field
            is_pdf_direct = ".pdf" in link_url.lower()
            summary = (
                f"此公告提供{'線上 PDF 文件' if is_pdf_direct else '外部活動／報名專頁'}連結，點擊下方按鈕即可直接前往檢視完整內容。"
            )
            content_text = f"{title}\n\n發佈單位：{unit}\n相關連結：{link_url}"
            content_html = (
                f"<p>{html_lib.escape(summary)}</p>"
                f"<p><a href=\"{html_lib.escape(link_url)}\" target=\"_blank\" rel=\"noopener noreferrer\">"
                f"{html_lib.escape(link_url)}</a></p>"
            )
            published_at = f"{date_iso} 08:00:00"
            attachments = (
                [{"name": f"{title}.pdf", "url": link_url, "size_bytes": 0}] if is_pdf_direct else []
            )
        else:
            det = details_map.get(nid, {})
            link_url = det.get("detail_url") or detail_view_url
            published_at = det.get("published_at") or f"{date_iso} 08:00:00"
            if det.get("author"):
                publisher = det["author"]
            content_text = det.get("content_text") or ""
            content_html = det.get("content_html") or ""
            attachments = det.get("attachments") or []
            summary = det.get("summary") or ""
            if not summary:
                if attachments:
                    summary = f"請參閱公告附件（共 {len(attachments)} 個檔案：{attachments[0]['name']} 等）。"
                else:
                    summary = f"由{unit}發佈之校園{category}，點擊可開啟楊梅高中原始公告頁面檢視詳情。"

        normalized_items.append(
            {
                "id": nid,
                "title": title,
                "date": date_iso,
                "published_at": published_at,
                "category": category,
                "board": raw["_board_name"],
                "unit": unit,
                "publisher": publisher,
                "clicks": clicks,
                "is_pinned": is_pinned,
                "content_type": content_type,
                "url": link_url,
                "official_detail_url": detail_view_url,
                "summary": summary,
                "content_text": content_text,
                "content_html": content_html,
                "attachments": attachments,
            }
        )

    # 排序：先依日期新到舊，同日依 newsId 新到舊（並讓前端可自由切換置頂優先或時間優先）
    normalized_items.sort(
        key=lambda x: (x["date"], int(x["id"]) if x["id"].isdigit() else 0),
        reverse=True,
    )

    # 建立豐富統計資料供 3D 場景中的各式儀表板即時渲染
    daily_counts_map: Dict[str, int] = {}
    for offset in range(DAYS_WINDOW, -1, -1):
        d_str = (today_date - datetime.timedelta(days=offset)).isoformat()
        daily_counts_map[d_str] = 0

    unit_counts: Dict[str, int] = {}
    category_counts: Dict[str, int] = {}
    total_clicks = 0
    pinned_count = 0
    attachment_total = 0

    for item in normalized_items:
        d = item["date"]
        if d in daily_counts_map:
            daily_counts_map[d] += 1
        unit_counts[item["unit"]] = unit_counts.get(item["unit"], 0) + 1
        category_counts[item["category"]] = category_counts.get(item["category"], 0) + 1
        total_clicks += item["clicks"]
        if item["is_pinned"]:
            pinned_count += 1
        attachment_total += len(item["attachments"])

    top_units = [
        {"unit": k, "count": v}
        for k, v in sorted(unit_counts.items(), key=lambda kv: (-kv[1], kv[0]))
    ]
    categories_stat = [
        {"category": k, "count": v}
        for k, v in sorted(category_counts.items(), key=lambda kv: (-kv[1], kv[0]))
    ]
    daily_trend = [{"date": k, "count": v} for k, v in daily_counts_map.items()]
    hottest_items = [
        {"id": it["id"], "title": it["title"], "clicks": it["clicks"], "unit": it["unit"], "date": it["date"]}
        for it in sorted(normalized_items, key=lambda x: x["clicks"], reverse=True)[:8]
    ]

    dataset = {
        "source": {
            "school_name": "桃園市立楊梅高級中等學校",
            "website": "https://www.ymhs.tyc.edu.tw/",
            "home_url": HOME_URL,
            "window_days": DAYS_WINDOW,
            "start_date": cutoff_date.isoformat(),
            "end_date": today_date.isoformat(),
            "updated_at": now_tw.isoformat(timespec="seconds"),
            "updated_at_display": now_tw.strftime("%Y-%m-%d %H:%M:%S (UTC+8)"),
        },
        "stats": {
            "total_count": len(normalized_items),
            "pinned_count": pinned_count,
            "total_clicks": total_clicks,
            "avg_clicks": round(total_clicks / len(normalized_items), 1) if normalized_items else 0,
            "attachment_count": attachment_total,
            "unit_count": len(unit_counts),
            "categories": categories_stat,
            "top_units": top_units,
            "daily_trend": daily_trend,
            "hottest": hottest_items,
        },
        "items": normalized_items,
    }
    return dataset


def main() -> int:
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    output_dir = os.path.join(repo_root, "data")
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "news.json")

    try:
        dataset = build_news_dataset()
    except Exception as exc:
        print(f"[錯誤] 擷取楊梅高中最新消息失敗：{exc}", file=sys.stderr)
        if os.path.exists(output_path):
            print("[備援] 保留既有 data/news.json 資料檔案以避免覆寫損毀。", file=sys.stderr)
            return 1
        raise

    if not dataset["items"] and os.path.exists(output_path):
        print("[警告] 本次擷取結果為 0 筆，保留既有 data/news.json 不覆寫。", file=sys.stderr)
        return 1

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(dataset, f, ensure_ascii=False, indent=2)

    print(
        f"[完成] 成功寫入 {len(dataset['items'])} 則最近 {DAYS_WINDOW} 天最新消息至 {output_path} "
        f"（總點閱：{dataset['stats']['total_clicks']}，附件數：{dataset['stats']['attachment_count']}）"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
