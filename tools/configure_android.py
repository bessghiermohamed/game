#!/usr/bin/env python3
"""Applies branded resources, portrait orientation and optional release signing
to the Capacitor-generated Android project."""
import os
import shutil
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ANDROID_RES = os.path.join(ROOT, 'android-res')
APP = os.path.join(ROOT, 'android', 'app', 'src', 'main')
TARGET_RES = os.path.join(APP, 'res')
MANIFEST = os.path.join(APP, 'AndroidManifest.xml')
BUILD_GRADLE = os.path.join(ROOT, 'android', 'app', 'build.gradle')

if not os.path.isdir(TARGET_RES):
    sys.exit('Generated Android project not found. Run `npx cap add android` first.')

if os.path.isdir(ANDROID_RES):
    shutil.copytree(ANDROID_RES, TARGET_RES, dirs_exist_ok=True)

with open(MANIFEST, 'r', encoding='utf-8') as f:
    xml = f.read()
if 'android:screenOrientation=' not in xml:
    xml = xml.replace('android:launchMode="singleTask"',
                      'android:launchMode="singleTask"\n            android:screenOrientation="portrait"')
    with open(MANIFEST, 'w', encoding='utf-8') as f:
        f.write(xml)

with open(BUILD_GRADLE, 'r', encoding='utf-8') as f:
    gradle = f.read()

version_code = os.environ.get('EOD_VERSION_CODE', '1')
version_name = os.environ.get('EOD_VERSION_NAME', '2.2.0')
gradle = gradle.replace('versionCode 1', f'versionCode {version_code}')
gradle = gradle.replace('versionName "1.0"', f'versionName "{version_name}"')

if os.environ.get('EOD_KEYSTORE'):
    signing = (
        '    signingConfigs {\n'
        '        release {\n'
        '            storeFile file(System.getenv("EOD_KEYSTORE"))\n'
        '            storePassword System.getenv("EOD_STORE_PASS")\n'
        '            keyAlias System.getenv("EOD_KEY_ALIAS")\n'
        '            keyPassword System.getenv("EOD_KEY_PASS")\n'
        '        }\n'
        '    }\n'
    )
    if 'signingConfigs {' not in gradle:
        gradle = gradle.replace('android {\n', 'android {\n' + signing, 1)
    gradle = gradle.replace('        release {\n            minifyEnabled false',
                            '        release {\n            signingConfig signingConfigs.release\n            minifyEnabled false')

with open(BUILD_GRADLE, 'w', encoding='utf-8') as f:
    f.write(gradle)

print('Configured Android project: branded icons, splash, portrait orientation, signing')
