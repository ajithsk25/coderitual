# Synthetic account-change review

The proposed handler loads an account by a request parameter. The old handler
loaded it through the caller's account scope. Logs previously included only the
operation name. The new error branch logs all request headers.
