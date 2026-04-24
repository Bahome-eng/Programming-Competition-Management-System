from django.contrib import admin
from django.http import HttpResponse

from .models import Problem, Competition, TestCase
from .pdf_utils import generate_competition_pdf


# ---------- TestCase inline ----------
class TestCaseInline(admin.TabularInline):
    model = TestCase
    extra = 1
    fields = ('order', 'input', 'expected', 'is_sample')


# ---------- Problem Admin ----------
@admin.register(Problem)
class ProblemAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'difficulty')
    search_fields = ('title',)
    list_filter = ('category', 'difficulty')
    inlines = [TestCaseInline]


# ---------- Competition Admin ----------
@admin.register(Competition)
class CompetitionAdmin(admin.ModelAdmin):
    list_display = ('name', 'year', 'status')
    search_fields = ('name',)
    list_filter = ('status', 'year')
    actions = ['export_pdf']

    def export_pdf(self, request, queryset):
        for competition in queryset:
            pdf = generate_competition_pdf(competition)
            response = HttpResponse(pdf, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{competition.name}.pdf"'
            return response

    export_pdf.short_description = "Download PDF"
