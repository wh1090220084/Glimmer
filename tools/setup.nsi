Unicode True
RequestExecutionLevel user
Name "面试导师"
OutFile "..\Morning-Mentor-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Morning-Mentor"
SetCompressor /SOLID lzma
Icon "..\src-tauri\icons\icon.ico"
!include "MUI2.nsh"
!include "FileFunc.nsh"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MorningMentor"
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
    CreateShortcut "$SMPROGRAMS\面试导师.lnk" "$INSTDIR\Morning-Mentor.exe"
    WriteRegStr HKCU "${REGKEY}" "DisplayName" "面试导师"
    WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "0.1.0"
    WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\Morning-Mentor.exe"
    WriteRegStr HKCU "${REGKEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  done:
SectionEnd

Section "Uninstall"
  Delete "$SMPROGRAMS\面试导师.lnk"
  Delete "$INSTDIR\Morning-Mentor.exe"
  Delete "$INSTDIR\Uninstall.exe"
  DeleteRegKey HKCU "${REGKEY}"
  RMDir "$INSTDIR"
SectionEnd
