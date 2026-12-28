Option Explicit

Dim fso, shell, scriptDir, rootDir, nodeExe, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
rootDir = fso.GetParentFolderName(scriptDir)

nodeExe = "C:\Program Files\nodejs\node.exe"
If Not fso.FileExists(nodeExe) Then
  nodeExe = "node"
End If

shell.CurrentDirectory = rootDir
cmd = """" & nodeExe & """ """ & scriptDir & "\tts-tunnel-bridge.js"""
shell.Run cmd, 0, False
