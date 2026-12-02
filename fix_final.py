file_path = './src/screens/ConversationScreen.tsx'

with open(file_path, 'r') as f:
    content = f.read()

# 1. Fix the messages channel: Chain .subscribe() to the end of the .on() block
content = content.replace(
    "      }\n    });\n    const timer = setTimeout(() => ch.subscribe(), 100);",
    "      }\n    }).subscribe();"
)

# 2. Fix the profile channel: Chain .subscribe() to the end of the .on() block
content = content.replace(
    "      });\n    });\n    const profileTimer = setTimeout(() => profileCh.subscribe(), 100);",
    "      });\n    }).subscribe();"
)

# 3. Fix the cleanup: Just remove the timers from the cleanup array
content = content.replace(
    "    return () => { clearTimeout(timer); clearTimeout(profileTimer); supabase.removeChannel(ch); supabase.removeChannel(profileCh); };",
    "    return () => { supabase.removeChannel(ch); supabase.removeChannel(profileCh); };"
)

with open(file_path, 'w') as f:
    f.write(content)

print("✅ Final patch applied perfectly!")
