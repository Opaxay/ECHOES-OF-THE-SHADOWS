; Un seul fichier à lancer : le jeu s'installe pour l'utilisateur, sans droits d'administrateur, puis s'ouvre.
Unicode true
!include "MUI2.nsh"
Name "Echoes of the Shadows"
OutFile "${SORTIE}"
InstallDir "$LOCALAPPDATA\Programs\Echoes of the Shadows"
RequestExecutionLevel user
; les sons et les images sont déjà compressés : seul le moteur l'est ici (deux fois plus vite, même poids)
SetCompressor lzma
SetCompressorDictSize 64
BrandingText " "
!define EXE "Echoes of the Shadows.exe"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\EchoesOfTheShadows"
!define MUI_ICON "${ICONE}"
!define MUI_UNICON "${ICONE}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${IMAGE}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_NOAUTOCLOSE
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1036 "ProductName" "Echoes of the Shadows"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation de Echoes of the Shadows"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "LegalCopyright" "Tom et Théo"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

Section
  SetOutPath "$INSTDIR"
  ; une version plus ancienne laisserait ses fichiers : on repart d'un dossier de jeu propre (les parties sont ailleurs, dans AppData)
  RMDir /r "$INSTDIR\resources"
  File /r /x app.asar "${DOSSIER}/*"
  SetCompress off
  SetOutPath "$INSTDIR\resources"
  File "${DOSSIER}/resources/app.asar"
  SetCompress auto
  SetOutPath "$INSTDIR"
  CreateShortCut "$DESKTOP\Echoes of the Shadows.lnk" "$INSTDIR\${EXE}"
  CreateShortCut "$SMPROGRAMS\Echoes of the Shadows.lnk" "$INSTDIR\${EXE}"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  WriteRegStr HKCU "${CLE}" "DisplayName" "Echoes of the Shadows"
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLE}" "Publisher" "Tom et Théo"
  WriteRegStr HKCU "${CLE}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKCU "${CLE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\Echoes of the Shadows.lnk"
  Delete "$SMPROGRAMS\Echoes of the Shadows.lnk"
  Delete "$INSTDIR\Desinstaller.exe"
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.pak"
  Delete "$INSTDIR\*.bin"
  Delete "$INSTDIR\*.dat"
  Delete "$INSTDIR\*.json"
  Delete "$INSTDIR\LICENSE*"
  Delete "$INSTDIR\version"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\resources"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${CLE}"
SectionEnd
