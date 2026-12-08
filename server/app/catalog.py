"""Courses and the instructors who teach them.

Keep in sync with COURSES in assets/js/course-request.js.
"""

INSTRUCTORS = {
    "mohammadreza-ghoddousi": "دکتر محمدرضا قدوسی",
    "mehdi-raftari": "دکتر مهدی رفتاری",
    "datis-khajeheian": "دکتر داتیس خواجه‌ئیان",
}

# What an instructor's profile shows until an admin edits it in the panel.
# Keep in sync with the text written in the instructor's HTML pages.
INSTRUCTOR_DEFAULTS = {
    "mohammadreza-ghoddousi": {
        "role": "مدرس هوش مصنوعی کاربردی",
        "intro": "مدرس دوره «کاربردهای هوش مصنوعی برای مدیران» در آکادمی تارا.",
        # Shown until a photo is uploaded; a file in assets/img/optimized/
        "photo": "instructor-ghoddousi.svg",
    },
    "mehdi-raftari": {
        "role": "مدرس مهارت‌های نرم و توسعه مدیران",
        "intro": "مدرس دوره «مهارت‌های نرم برای مدیران» در آکادمی تارا.",
        "photo": "instructor-raftari.svg",
    },
    "datis-khajeheian": {
        "role": "مدرس رهبری سازمانی",
        "intro": "مدرس دوره «شایستگی‌های پنج‌گانه رهبری در سازمان» در آکادمی تارا.",
        "photo": "instructor-khajeheian.svg",
    },
}

COURSES = {
    "ai-applications-for-managers": {"title": "کاربردهای هوش مصنوعی برای مدیران", "instructors": ["mohammadreza-ghoddousi"]},
    "soft-skills-for-managers": {"title": "مهارت‌های نرم برای مدیران", "instructors": ["mehdi-raftari"]},
    "five-leadership-competencies": {"title": "شایستگی‌های پنج‌گانه رهبری در سازمان", "instructors": ["datis-khajeheian"]},
}
