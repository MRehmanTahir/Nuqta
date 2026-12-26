@echo off
rem Makes Nuqta.exe with the compiler that comes with Windows
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ /win32icon:"%~dp0nuqta.ico" /out:"%~dp0..\Nuqta.exe" "%~dp0Nuqta.cs"
