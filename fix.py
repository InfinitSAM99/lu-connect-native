import re

file_path = './src/screens/ConversationScreen.tsx'

with open(file_path, 'r') as f:
    content = f.read()

# 1. Fix the messages channel
content = content.replace(
    "    const timer = setTimeout(() => ch.subscribe(), 100);\n", 
    ""
)
content = content.replace(
    "      }\n    });\n    const profileCh =",
    "      }\n    }).subscribe();\n    const profileCh ="
)

# 2. Fix the profiles channel
content = content.replace(
    "    const profileTimer = setTimeout(() => profileCh.subscribe(), 100);\n",
    ""
)
content = content.replace(
    "      });\n    });\n    return () => { clearTimeout(timer);",
    "      });\n    }).subscribe();\n    return () => {"
)

# 3. Clean up the return function
content = content.replace(
    "    return () => { clearTimeout(timer); clearTimeout(profileTimer); supabase.removeChannel(ch); supabase.removeChannel(profileCh); };",
    "    return () => { supabase.removeChannel(ch); supabase.removeChannel(profileCh); };"
)

with open(file_path, 'w') as f:
    f.write(content)

print("✅ Patch applied successfully!")
