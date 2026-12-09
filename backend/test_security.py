from app.security import hash_password, verify_password

password = "ravi123"

hashed = hash_password(password)

print("Original password:", password)
print("Hashed password:", hashed)

print("Correct password:", verify_password("ravi123", hashed))
print("Wrong password:", verify_password("wrong123", hashed))