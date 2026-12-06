' Start the mk agent (agent\agent.js) with no window: it runs printop's Illustrator
' jobs on this PC. Put a shortcut to this file in the Windows Startup folder
' (Win+R, shell:startup) so it starts at sign-in. Running it again is harmless: a
' second agent exits at once. It opens its status page only while it isn't set up yet;
' agent_status.vbs opens it any time. Uses the portable nester\node.exe shipped in
' MK.zip, else Node from the PATH.
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
node = dir & "\nester\node.exe"
If Not fso.FileExists(node) Then node = "node"
CreateObject("WScript.Shell").Run """" & node & """ """ & dir & "\agent\agent.js""", 0, False
