from django.contrib import admin
from django.http import HttpResponse
from .models import Problem, Competition, Submission, TestCase
from .pdf_utils import generate_competition_pdf


# ---------- Problem Admin ----------
@admin.register(Problem)
class ProblemAdmin(admin.ModelAdmin):
    list_display = ('title', 'difficulty')
    search_fields = ('title',)
    list_filter = ('difficulty',)


# ---------- Competition Admin ----------
@admin.register(Competition)
class CompetitionAdmin(admin.ModelAdmin):
    list_display = ('name',)
    search_fields = ('name',)
    actions = ['export_pdf']

    def export_pdf(self, request, queryset):
        for competition in queryset:
            pdf = generate_competition_pdf(competition)

            response = HttpResponse(pdf, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{competition.name}.pdf"'
            return response

    export_pdf.short_description = "Download PDF"


# ---------- Submission Admin ----------
@admin.register(Submission)
class SubmissionAdmin(admin.ModelAdmin):
    list_display = ('user', 'problem', 'language', 'score')
    search_fields = ('user__username', 'problem__title')
    list_filter = ('language', 'score')

#test case admin 
@admin.register(TestCase)
class TestCaseAdmin(admin.ModelAdmin):
    list_display = ('problem', 'is_sample')
    list_filter = ('problem', 'is_sample')