from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from io import BytesIO


def generate_competition_pdf(competition):
    buffer = BytesIO()
    p = canvas.Canvas(buffer, pagesize=letter)

    y = 750

    # Title
    p.setFont("Helvetica-Bold", 16)
    p.drawString(100, y, f"Competition: {competition.name}")
    y -= 40

    # Problems
    p.setFont("Helvetica", 12)

    for i, problem in enumerate(competition.problems.all(), start=1):
        if y < 100:
            p.showPage()
            y = 750

        p.drawString(50, y, f"{i}. {problem.title}")
        y -= 20

        p.drawString(70, y, f"Difficulty: {problem.difficulty}")
        y -= 20

        p.drawString(70, y, "Description:")
        y -= 15
        p.drawString(90, y, problem.description[:100])
        y -= 30

        p.drawString(70, y, "Input:")
        y -= 15
        p.drawString(90, y, problem.input_format[:100])
        y -= 30

        p.drawString(70, y, "Output:")
        y -= 15
        p.drawString(90, y, problem.output_format[:100])
        y -= 40

    p.save()
    buffer.seek(0)
    return buffer
