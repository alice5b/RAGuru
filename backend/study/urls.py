from django.urls import path

from study import views as v

urlpatterns = [
    path("health", v.health),
    path("dashboard", v.dashboard),
    path("settings", v.get_settings),
    path("data", v.clear_data),
    path("documents/upload", v.upload),
    path("documents", v.documents),
    path("documents/<str:document_id>", v.document_detail),
    path("chat", v.chat),
    path("chat/history", v.chat_history),
    path("chat/<str:conversation_id>", v.chat_detail),
    path("summarize", v.summarize),
    path("quiz/generate", v.quiz_generate),
    path("quiz/answer", v.quiz_answer),
    path("flashcards/generate", v.flashcards),
    path("exam/generate", v.exam),
]
