from typing import Annotated

from fastapi import APIRouter, Path, Query, Request

from ads.connectors.base import SourceDataset, SourcePage
from ads.connectors.openaire import OpenAIREConnector
from ads.connectors.zenodo import ZenodoConnector

router = APIRouter(prefix="/api/sources", tags=["Fontes"])
SearchText = Annotated[str, Query(min_length=1, max_length=200)]
Page = Annotated[int, Query(ge=1, le=10000)]
PageSize = Annotated[int, Query(ge=1, le=100)]


def openaire(request: Request) -> OpenAIREConnector:
    token = request.app.state.settings.openaire_token
    return OpenAIREConnector(
        request.app.state.upstream, token.get_secret_value() if token else None
    )


@router.get("/openaire/datasets", response_model=SourcePage)
async def search_openaire(
    request: Request, q: SearchText, page: Page = 1, page_size: PageSize = 20
):
    return await openaire(request).search(q, page, page_size)


@router.get("/openaire/datasets/{identifier}", response_model=SourceDataset)
async def detail_openaire(request: Request, identifier: str):
    return await openaire(request).detail(identifier)


@router.get("/zenodo/datasets", response_model=SourcePage)
async def search_zenodo(request: Request, q: SearchText, page: Page = 1, page_size: PageSize = 20):
    return await ZenodoConnector(request.app.state.upstream).search(q, page, page_size)


@router.get("/zenodo/datasets/{identifier}", response_model=SourceDataset)
async def detail_zenodo(request: Request, identifier: Annotated[int, Path(ge=1)]):
    return await ZenodoConnector(request.app.state.upstream).detail(identifier)
