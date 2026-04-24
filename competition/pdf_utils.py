from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from io import BytesIO


def generate_competition_pdf(competition, division_filter=None):
    """
    Generate a PDF of a competition. If division_filter is provided
    (one of 'Novice', 'Advanced', 'Practice'), only problems in that
    division are included. Otherwise all divisions are rendered.
    """
    buffer = BytesIO()
    p = canvas.Canvas(buffer, pagesize=letter)
    width, height = letter
    y = height - 50

    # ===== TITLE =====
    p.setFont("Helvetica-Bold", 18)
    p.drawCentredString(width / 2, y, f"{competition.name}")
    y -= 40
    p.setFont("Helvetica", 12)
    p.drawCentredString(width / 2, y, "Programming Contest")
    y -= 40

    p.line(50, y, width - 50, y)
    y -= 30

    # ===== SORT PROBLEMS BY CATEGORY =====
    problems = competition.problems.all()
    novice   = [pr for pr in problems if pr.category == 'Novice']
    advanced = [pr for pr in problems if pr.category == 'Advanced']
    practice = [pr for pr in problems if pr.category == 'Practice']

    problem_counter = 1

    # ===== FUNCTION TO DRAW PROBLEM =====
    def draw_problem(problem, y, counter):
        p.setFont("Helvetica-Bold", 14)
        p.drawString(50, y, f"Problem {counter}: {problem.title}")
        y -= 20
        p.setFont("Helvetica-Oblique", 10)
        p.drawString(50, y, f"Category: {problem.category} | Difficulty: {problem.difficulty}")
        y -= 20
        p.setFont("Helvetica", 11)

        def draw_block(title, content, y):
            p.setFont("Helvetica-Bold", 11)
            p.drawString(50, y, title)
            y -= 15
            p.setFont("Helvetica", 10)
            lines = (content or '').split('\n')
            for line in lines:
                if y < 80:
                    p.showPage()
                    y = height - 50
                p.drawString(60, y, line[:90])
                y -= 15
            y -= 10
            return y

        y = draw_block("Description:", problem.description, y)
        y = draw_block("Input:",       problem.input_format, y)
        y = draw_block("Output:",      problem.output_format, y)
        p.line(50, y, width - 50, y)
        y -= 30
        return y

    def draw_section(label, items, y, counter):
        if not items:
            return y, counter
        if y < 100:
            p.showPage()
            y = height - 50
        p.setFont("Helvetica-Bold", 14)
        p.drawString(50, y, f"=== {label} PROBLEMS ===")
        y -= 30
        for problem in items:
            if y < 100:
                p.showPage()
                y = height - 50
            y = draw_problem(problem, y, counter)
            counter += 1
        return y, counter

    # Optional filtering: only render the requested division
    if division_filter:
        filter_lower = division_filter.lower()
        if filter_lower == 'novice':
            y, problem_counter = draw_section("NOVICE",   novice,   y, problem_counter)
        elif filter_lower == 'advanced':
            y, problem_counter = draw_section("ADVANCED", advanced, y, problem_counter)
        elif filter_lower == 'practice':
            y, problem_counter = draw_section("PRACTICE", practice, y, problem_counter)
    else:
        y, problem_counter = draw_section("PRACTICE", practice, y, problem_counter)
        y, problem_counter = draw_section("NOVICE",   novice,   y, problem_counter)
        y, problem_counter = draw_section("ADVANCED", advanced, y, problem_counter)

    p.save()
    buffer.seek(0)
    return buffer
