from django.contrib import admin
from .models import Problem, Competition, Submission

## API 03.22 MADE SOME CHANGES TO RUN THIS BASED ON THE API IMPLEMENTATION COMMENTED OUT PARTS ARE ORIGINAL 
# ---------- Problem Admin ----------
@admin.register(Problem)
class ProblemAdmin(admin.ModelAdmin):
    list_display = ('title', 'difficulty',) #'created_by')
    search_fields = ('title',)
    list_filter = ('difficulty',)
    ordering = ('title',)


# ---------- Competition Admin ----------
@admin.register(Competition)
class CompetitionAdmin(admin.ModelAdmin):
    list_display = ('name',) # 'level')
    search_fields = ('name',)
 #   list_filter = ('level',)


# ---------- Submission Admin ----------
@admin.register(Submission)
class SubmissionAdmin(admin.ModelAdmin):
    list_display = ('user', 'problem', 'score')
    search_fields = ('user__username', 'problem__title')
    list_filter = ('score',)
