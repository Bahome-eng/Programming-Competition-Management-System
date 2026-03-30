Notes on changes, updates or any other info the team should know about this repository.

03.22
modified files are : compapp: settings.py, urls.py, competition: views.py, admin.py
new files are : competition: serializers.py, permissions.py, urls.py, testSerializers.py
new dependenices are : bleach
You can find the new additions accompanied by # API 03.22
I commented out a few fields that are part of UI...
This is a first version of the API side. I plan to harden the code and test it more to find bugs and weakpoints. Also create .competition:testAPIs.py

modified files: competition : apps.py, models.py, admin.py, urls.py
tech stack addition: docker
This introduces test cases to be added for the problems. It also introduces docker int 
our project. Docker in this case will be used to test student submitions in a container so they can 
break the website. 