# Programming Competition Management System (PCMS)

A web-based platform for managing programming competitions and problem repositories. The system helps schools and organizations organize competitions, manage users, assign problems, and provide a structured environment for student participation.

## Motivation

Many students are interested in participating in programming competitions, but schools often lack a structured system for organizing contests and managing programming problems. We developed this project to simplify competition management and create a more organized platform for students, contributors, and administrators.

## Features

- User authentication and Role-Based Access Control (RBAC)
- Administrator, Competition Manager, and Contributor roles
- Problem repository management
- Competition creation and organization
- Problem categorization:
  - Practice
  - Novice
  - Advanced
- Reusable problems across competitions
- Competition PDF generation
- User account management
- Dashboard with statistics
- Search and filtering
- Django Admin integration

## User Roles

### Administrator
- Full system access
- Manage users and permissions
- Add/Edit/Delete problems
- Create and manage competitions
- Generate competition PDFs

### Competition Manager
- View dashboard
- Add/Edit problems
- Create/Edit competitions
- Generate PDFs
- Cannot modify users or permissions

### Contributor
- View dashboard
- View competitions
- Add/Edit problems
- Limited system access

## Technology Stack

Frontend:
- HTML
- CSS
- Bootstrap
- JavaScript

Backend:
- Python
- Django

Database:
- MySQL

Deployment:
- Railway

Version Control:
- GitHub

## My Contributions

- Implemented backend administrative functionality
- Configured role-based permissions using Django Groups and Permissions
- Worked on Role-Based Access Control (RBAC) implementation
- Managed user roles and competition administration
- Contributed backend integration and system improvements

## Project Structure

```text
compapp/
competition/
manage.py
requirements.txt
```

## Installation

```bash
git clone <repository-url>
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

## Team Project

Developed collaboratively as a Computer Science capstone project at Elmhurst University.
