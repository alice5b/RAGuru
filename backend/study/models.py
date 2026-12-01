from django.db import models


class Document(models.Model):
    id = models.CharField(primary_key=True, max_length=12)
    name = models.CharField(max_length=200)
    sha256 = models.CharField(max_length=64, db_index=True)
    size = models.IntegerField(default=0)
    pages = models.IntegerField(default=0)
    chunks = models.IntegerField(default=0)
    status = models.CharField(max_length=20, default="processing")  # processing | ready | failed
    error = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)


class Conversation(models.Model):
    id = models.CharField(primary_key=True, max_length=12)
    title = models.CharField(max_length=120)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class Message(models.Model):
    id = models.CharField(primary_key=True, max_length=12)
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=12)
    content = models.TextField()
    sources = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)


class Quiz(models.Model):
    id = models.CharField(primary_key=True, max_length=12)
    data = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)


class Activity(models.Model):
    kind = models.CharField(max_length=20)
    detail = models.CharField(max_length=300)
    created_at = models.DateTimeField(auto_now_add=True)
