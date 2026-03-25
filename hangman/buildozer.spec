[app]

# (str) Title of your application
title = Hangman

# (str) Package name
package.name = hangman

# (str) Package domain
package.domain = org.hangman.signal

# (str) Source code where the main.py lives
source.dir = .

# (str) Source files to include
source.include_exts = py,png,jpg,kv,atlas,json,txt

# (list) Source files to exclude
source.exclude_dirs = __pycache__,.git

# (str) Application versioning
version = 1.0.0

# (list) Application requirements
requirements = python3,kivy,numpy,scipy,pydub,pillow

# (str) Supported orientation
orientation = portrait

# (bool) Fullscreen
fullscreen = 0

# (str) Presplash of the application
#presplash.filename = %(source.dir)s/../hangman_icon.png

# (str) Icon of the application
icon.filename = %(source.dir)s/../hangman_icon.png

# (list) Permissions
android.permissions = WRITE_EXTERNAL_STORAGE,READ_EXTERNAL_STORAGE,RECORD_AUDIO

# (int) Target Android API
android.api = 33

# (int) Minimum API
android.minapi = 26

# (str) Android NDK version
android.ndk = 25b

# (int) Android NDK API
android.ndk_api = 26

# (str) The Android arch to build for
android.archs = arm64-v8a

# (bool) Accept SDK license
android.accept_sdk_license = True

# (str) Release format
android.release_artifact = apk

# (str) Debug format
android.debug_artifact = apk

# (bool) Use private storage
android.private_storage = True

# (str) Logcat filters
android.logcat_filters = *:S python:D

# (bool) Logcat only activity pid
android.logcat_pid_only = False

# Copy parent signal9_decrypt.py into the APK
# source.include_patterns = ../signal9_decrypt.py

[buildozer]

# (int) Log level
log_level = 2

# (int) Display warning if run as root
warn_on_root = 1
