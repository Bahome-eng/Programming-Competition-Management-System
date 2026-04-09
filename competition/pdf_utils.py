from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from io import BytesIO


def generate_competition_pdf(competition):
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

    # Divider line
    p.line(50, y, width - 50, y)
    y -= 30

    # ===== SORT PROBLEMS =====
    problems = competition.problems.all()

    novice = [p for p in problems if p.difficulty.lower() in ["practice", "novice"]]
    advanced = [p for p in problems if p.difficulty.lower() not in ["practice", "novice"]]

    problem_counter = 1

    # ===== FUNCTION TO DRAW PROBLEM =====
    def draw_problem(problem, y, counter):
        p.setFont("Helvetica-Bold", 14)
        p.drawString(50, y, f"Problem {counter}: {problem.title}")
        y -= 20

        p.setFont("Helvetica-Oblique", 10)
        p.drawString(50, y, f"Difficulty: {problem.difficulty}")
        y -= 20

        p.setFont("Helvetica", 11)

        def draw_block(title, content, y):
            p.setFont("Helvetica-Bold", 11)
            p.drawString(50, y, title)
            y -= 15

            p.setFont("Helvetica", 10)

            lines = content.split('\n')
            for line in lines:
                if y < 80:
                    p.showPage()
                    y = height - 50
                p.drawString(60, y, line[:90])
                y -= 15

            y -= 10
            return y

        y = draw_block("Description:", problem.description, y)
        y = draw_block("Input:", problem.input_format, y)
        y = draw_block("Output:", problem.output_format, y)

        # Divider
        p.line(50, y, width - 50, y)
        y -= 30

        return y

    # ===== NOVICE SECTION =====
    if novice:
        p.setFont("Helvetica-Bold", 14)
        p.drawString(50, y, "=== NOVICE PROBLEMS ===")
        y -= 30

        for problem in novice:
            if y < 100:
                p.showPage()
                y = height - 50
            y = draw_problem(problem, y, problem_counter)
            problem_counter += 1

    # ===== ADVANCED SECTION =====
    if advanced:
        if y < 100:
            p.showPage()
            y = height - 50

        p.setFont("Helvetica-Bold", 14)
        p.drawString(50, y, "=== ADVANCED PROBLEMS ===")
        y -= 30

        for problem in advanced:
            if y < 100:
                p.showPage()
                y = height - 50
            y = draw_problem(problem, y, problem_counter)
            problem_counter += 1

    p.save()
    buffer.seek(0)
    return buffer
