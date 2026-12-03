from typing import Annotated

from pydantic import StringConstraints

from app.config import MIN_PASSWORD_LENGTH


def bounded_text(max_length: int, min_length: int = 1):
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
    ]


Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=3, max_length=50, pattern=r"^[A-Za-z0-9._-]+$"
    ),
]
PersonName = bounded_text(120)
GradeLevel = bounded_text(40)
CourseName = bounded_text(120)
Subject = bounded_text(80)
Term = bounded_text(40)
Grade = bounded_text(10)
Category = bounded_text(60)
LongText = bounded_text(4000)
OptionalLongText = bounded_text(4000, min_length=0)
Phone = bounded_text(40)
NewPassword = Annotated[str, StringConstraints(min_length=MIN_PASSWORD_LENGTH, max_length=72)]
CurrentPassword = Annotated[str, StringConstraints(min_length=1, max_length=72)]
