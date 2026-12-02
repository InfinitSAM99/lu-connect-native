file_path = './src/screens/AudioCallScreen.tsx'

with open(file_path, 'r') as f:
    content = f.read()

# 1. Update the ActiveCallView UI to include the E2EE lock text
content = content.replace(
    """        <Text style={[styles.statusText, { color: '#22c55e' }]}>
          {formatDuration(callDuration)}
        </Text>
      </View>""",
    """        <Text style={[styles.statusText, { color: '#22c55e' }]}>
          {formatDuration(callDuration)}
        </Text>
        
        {/* 🔒 E2EE BADGE */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, backgroundColor: 'rgba(34,197,94,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }}>
          <Ionicons name="lock-closed" size={14} color="#22c55e" />
          <Text style={{ color: '#22c55e', fontSize: 12, fontWeight: '600', marginLeft: 6 }}>
            End-to-end encrypted
          </Text>
        </View>
        
      </View>"""
)

with open(file_path, 'w') as f:
    f.write(content)

print("✅ E2EE UI Badge added to AudioCallScreen!")
