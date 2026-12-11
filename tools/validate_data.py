"""بررسی یکپارچگی داده‌های نمونه‌ی JSON (کلیدهای خارجی و قوانین کسب‌وکار فاز ۱).
اجرا:  python tools/validate_data.py
"""
import json, os, sys

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
T = {}
for n in ["users", "categories", "articles", "readingItems", "shares", "summaries", "summaryAttachments", "notes", "comments"]:
    with open(os.path.join(D, n + ".json"), encoding="utf-8") as f:
        T[n] = json.load(f)

errs = []
ids = {n: {r["id"] for r in rows} for n, rows in T.items()}
for n, rows in T.items():
    if len(ids[n]) != len(rows):
        errs.append(n + ": شناسه‌ی تکراری")

users = {u["id"]: u for u in T["users"]}
arts = {a["id"]: a for a in T["articles"]}
shares = {(s["articleId"], s["recipientId"]): s for s in T["shares"]}


def has_access(uid, aid):
    return arts[aid]["ownerId"] == uid or (aid, uid) in shares


for a in T["articles"]:
    if a["ownerId"] not in users: errs.append("مقاله %d: صاحب نامعتبر" % a["id"])
    if a["categoryId"] not in ids["categories"]: errs.append("مقاله %d: دسته‌بندی نامعتبر" % a["id"])
    if not 1900 <= a["year"] <= 2026: errs.append("مقاله %d: سال" % a["id"])
for s in T["shares"]:
    if s["articleId"] not in arts or s["recipientId"] not in users: errs.append("اشتراک %d نامعتبر" % s["id"])
    elif s["recipientId"] == arts[s["articleId"]]["ownerId"]: errs.append("اشتراک %d با خود صاحب (BR-14)" % s["id"])
    if s["permission"] not in ("VIEW", "COMMENT"): errs.append("اشتراک %d: سطح" % s["id"])
seen = set()
for r in T["readingItems"]:
    k = (r["userId"], r["articleId"])
    if k in seen: errs.append("آیتم فهرست تکراری %s (BR-28)" % (k,))
    seen.add(k)
    if not has_access(*k): errs.append("آیتم فهرست %d بدون دسترسی (BR-28)" % r["id"])
    if r["status"] == "QUEUED" and (r["startedAt"] or r["finishedAt"]): errs.append("آیتم %d: تاریخ در صف" % r["id"])
    if r["status"] == "READING" and (not r["startedAt"] or r["finishedAt"]): errs.append("آیتم %d: تاریخ در حال مطالعه" % r["id"])
    if r["status"] == "DONE" and not (r["startedAt"] and r["finishedAt"]): errs.append("آیتم %d: تاریخ تمام‌شده" % r["id"])
seen = set()
for s in T["summaries"]:
    k = (s["articleId"], s["authorId"])
    if k in seen: errs.append("خلاصه‌ی تکراری %s (BR-20)" % (k,))
    seen.add(k)
    if not has_access(s["authorId"], s["articleId"]): errs.append("خلاصه %d بدون دسترسی" % s["id"])
    if len(s["content"]) > 10000: errs.append("خلاصه %d طولانی" % s["id"])
cnt = {}
for a in T["summaryAttachments"]:
    cnt[a["summaryId"]] = cnt.get(a["summaryId"], 0) + 1
    if a["summaryId"] not in ids["summaries"]: errs.append("ضمیمه %d: خلاصه نامعتبر" % a["id"])
    if a["size"] > 5 * 1024 * 1024: errs.append("ضمیمه %d بزرگ" % a["id"])
if any(v > 3 for v in cnt.values()): errs.append("بیش از ۳ ضمیمه (BR-22)")
for n in T["notes"]:
    if not has_access(n["authorId"], n["articleId"]): errs.append("یادداشت %d بدون دسترسی" % n["id"])
rated = set()
for c in T["comments"]:
    if c["articleId"] not in arts or c["authorId"] not in users: errs.append("نظر %d نامعتبر" % c["id"])
    if c["rating"] is not None:
        if not 1 <= c["rating"] <= 5: errs.append("نظر %d: امتیاز" % c["id"])
        k = (c["articleId"], c["authorId"])
        if k in rated: errs.append("بیش از یک نظر امتیازدار %s (BR-25)" % (k,))
        rated.add(k)
    if not 1 <= len(c["content"]) <= 2000: errs.append("نظر %d: طول" % c["id"])
    if c["sectionRef"] and len(c["sectionRef"]) > 100: errs.append("نظر %d: sectionRef" % c["id"])
if sum(1 for u in T["users"] if u["role"] == "ADMIN" and u["isActive"]) < 1: errs.append("ادمین فعال وجود ندارد")

print("خطا:" if errs else "داده‌ها معتبرند ✔")
for e in errs: print(" -", e)
sys.exit(1 if errs else 0)
