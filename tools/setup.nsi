Unicode True
RequestExecutionLevel user
Name "面试导师"
!ifdef TEST_INSTALL
  OutFile "..\.build\SmokeSetup.exe"
  !define LINKNAME "MorningMentorSmoke"
  !define APPKEY "MorningMentorSmoke"
!else
  OutFile "..\Morning-Mentor-Setup.exe"
  !define LINKNAME "面试导师"
  !define APPKEY "MorningMentor"
!endif
InstallDir "$LOCALAPPDATA\Programs\Morning-Mentor"
SetCompressor /SOLID lzma
Icon "..\src-tauri\icons\icon.ico"
!include "MUI2.nsh"
!include "FileFunc.nsh"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPKEY}"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Section
  SetOutPath "$INSTDIR"
  File "..\Morning-Mentor.exe"
  ${GetParameters} $0
  ${GetOptions} $0 "/EXTRACT" $1
  IfErrors register done
  register:
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    CreateShortcut "$SMPROGRAMS\${LINKNAME}.lnk" "$INSTDIR\Morning-Mentor.exe"
    WriteRegStr HKCU "${REGKEY}" "DisplayName" "面试导师"
    WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "${APP_VERSION}"
    WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\Morning-Mentor.exe"
    WriteRegStr HKCU "${REGKEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  done:
SectionEnd

Section "Uninstall"
  Delete "$SMPROGRAMS\${LINKNAME}.lnk"
  Delete "$INSTDIR\Morning-Mentor.exe"
  Delete "$INSTDIR\Uninstall.exe"
  DeleteRegKey HKCU "${REGKEY}"
  RMDir "$INSTDIR"
SectionEnd
