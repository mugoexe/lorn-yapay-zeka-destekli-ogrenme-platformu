[Setup]
AppId=com.lorn.desktop
AppName=LORN
AppVersion={#Version}
AppPublisher=LORN
DefaultDirName={localappdata}\Programs\LORN
DefaultGroupName=LORN
DisableProgramGroupPage=yes
DisableWelcomePage=no
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#Output}
OutputBaseFilename=LORN-{#Version}-windows-x64-setup
SetupIconFile=..\src-tauri\icons\icon.ico
UninstallDisplayIcon={app}\bin\lorn-desktop.exe
Compression=lzma2/normal
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
MinVersion=10.0
[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"
[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked
[Files]
Source: "{#Payload}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\LORN"; Filename: "{app}\bin\lorn-desktop.exe"
Name: "{group}\LORN - Kurulum"; Filename: "{app}\bin\lorn-desktop.exe"; Parameters: "--setup"
Name: "{autodesktop}\LORN"; Filename: "{app}\bin\lorn-desktop.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\bin\lorn-desktop.exe"; Description: "{cm:LaunchProgram,LORN}"; Flags: nowait postinstall skipifsilent
