file_path = './src/screens/AudioCallScreen.tsx'

with open(file_path, 'r') as f:
    content = f.read()

# 1. Update the import to include useRNE2EEManager
content = content.replace(
    "import { LiveKitRoom, AudioSession, useRoomContext, useLocalParticipant } from '@livekit/react-native';",
    "import { LiveKitRoom, AudioSession, useRoomContext, useLocalParticipant, useRNE2EEManager } from '@livekit/react-native';"
)

# 2. Add the sharedKey state
content = content.replace(
    "  const [livekitUrl, setLivekitUrl] = useState<string | null>(null);",
    "  const [livekitUrl, setLivekitUrl] = useState<string | null>(null);\n  const [sharedKey, setSharedKey] = useState<string | null>(null);"
)

# 3. Save the sharedKey when fetched from Render
content = content.replace(
    "          setLivekitUrl(data.url || 'wss://your-livekit-server-url');",
    "          setLivekitUrl(data.url || 'wss://your-livekit-server-url');\n          setSharedKey(data.sharedKey);"
)

# 4. Initialize the E2EE Manager before rendering LiveKitRoom
content = content.replace(
    "  if (callStatus === 'active' && livekitToken && livekitUrl) {\n    return (",
    "  if (callStatus === 'active' && livekitToken && livekitUrl) {\n    const e2eeManager = sharedKey ? useRNE2EEManager({ sharedKey, dataChannelEncryption: true }) : undefined;\n\n    return ("
)

# 5. Pass the E2EE options into LiveKitRoom
content = content.replace(
    "        audio={true}\n        video={false}\n      >",
    "        audio={true}\n        video={false}\n        options={{ e2ee: e2eeManager }}\n      >"
)

with open(file_path, 'w') as f:
    f.write(content)

print("✅ AudioCallScreen.tsx patched with E2EE!")
