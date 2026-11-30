from django.urls import path

from .views import (
    ESewaInitiateView,
    ESewaVerifyView,
    PaymentDetailView,
    PaymentListCreateView,
)


urlpatterns = [
    path(
        "esewa/initiate/",
        ESewaInitiateView.as_view(),
        name="esewa-initiate",
    ),
    path(
        "esewa/verify/",
        ESewaVerifyView.as_view(),
        name="esewa-verify",
    ),
    path(
        "",
        PaymentListCreateView.as_view(),
        name="payment-list-create",
    ),
    path(
        "<int:pk>/",
        PaymentDetailView.as_view(),
        name="payment-detail",
    ),
]
