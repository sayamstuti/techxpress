from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler


def standardized_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None

    detail = response.data
    message = "Request failed"
    if isinstance(detail, dict):
        if "detail" in detail:
            message = str(detail["detail"])
        elif "non_field_errors" in detail:
            message = str(detail["non_field_errors"][0])
        else:
            first_key = next(iter(detail), None)
            if first_key:
                val = detail[first_key]
                message = f"{first_key}: {val[0] if isinstance(val, list) else val}"
    elif isinstance(detail, list) and detail:
        message = str(detail[0])

    response.data = {
        "success": False,
        "error": {
            "code": response.status_code,
            "message": message,
            "details": detail,
        },
    }
    return response
