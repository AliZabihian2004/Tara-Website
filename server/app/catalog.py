"""Courses and the instructors who teach them.

Keep in sync with COURSES in assets/js/course-request.js.
"""

INSTRUCTORS = {
    "mohammadreza-ghoddousi": "دکتر محمدرضا قدوسی",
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
}

COURSES = {
    "ai-applications-for-managers": {"title": "کاربردهای هوش مصنوعی برای مدیران", "instructors": ["mohammadreza-ghoddousi"]},
}
